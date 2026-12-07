---
id: SKILL-134
title: Recap de gate : separer le bandeau informatif de la gate bloquante conditionnelle
type: ticket
status: shipped
priority: should
exec:
  model: opus
  effort: high
  review: deep
  matured: 2026-09-15
---

# SKILL-134

## Problème

Un récap qui se ferme sur `Procéder ? (oui / non — défaut oui)` porte deux rôles
incompatibles : **informer** (montrer la ligne `Repo`, le lot, le triplet — ce que
l'utilisateur ne voit nulle part ailleurs) et **demander une autorisation** qui n'est
pas nécessaire, puisque l'invocation explicite du skill EST le go. La dernière chose
que l'agent émet est donc une question adressée à l'utilisateur, et rendre la main est
la réponse canonique à l'émission d'une question. La prose qui corrige — « Sinon
**continuer** : un skill invoqué explicitement ne redemande pas l'autorisation qu'il
vient de recevoir » — est **après** la clôture du bloc : elle agit à la relecture,
jamais au moment d'émettre.

Cinq candidats de mémoire portent cette friction (`recap-defaut-oui-traite-comme-bloquant`
n=4 · `mature_recap_blocking_gate` · `sdd_run_ticket_recap_blocking` ·
`skill_invocation_is_the_goahead` n=2 · `confirmation-apres-le-go` n=2), et un sixième
en porte le symptôme inverse : `recap-barriere-inobservable-en-un-tour` — le même bloc
se dit « barrière avant la première mutation » **et** « défaut oui », deux clauses
qu'un seul tour d'agent ne peut pas satisfaire ensemble. Troisième occurrence de
celui-là le 2026-09-13 (session `8b0faa77`, whereismycard, 14:11:44) : le récap de
`/mature` est rendu **après** les écritures de spec, l'agent l'écrivant lui-même —
« ⚠️ Je l'ai franchie en partie ».

Traitement retenu en conversation (T2) : **séparer les deux rôles**. Un bandeau
informatif, toujours rendu, jamais interrogatif ; une gate réellement bloquante rendue
**seulement** sur signal anormal (`⚠️ CROSS-REPO`, `⛔ STOP` statut `parked`/`wont`,
escalades hors lot non traitées). Sur le chemin nominal il n'y a plus de question du
tout, donc plus de support au défaut ; sur le chemin anormal, l'arrêt est correct et
la question est honnête.

⚠️ **Ce ticket renverse la décision D9 de SKILL-98**, qui a fait de « défaut oui » la
bonne réponse : la clause devient « le chemin nominal ne porte aucune interrogation ».
Renversement assumé, pas ajustement — à trancher à la maturation.

**Porteurs constatés** — `grep -rn "défaut oui\|Procéder ?" commands/ steps/ __tests__/`
(2026-09-13) rend quatre sites de prose et deux tests :

| Site | Nature |
|---|---|
| `commands/mature.md:644` | ligne normative, **dans** le bloc de gabarit |
| `commands/sdd-run-ticket.md:398` | ligne normative, **dans** le bloc de gabarit |
| `commands/sdd-run-ticket.md:1709` | § Cas d'usage : `Procéder ? (oui / non)` — **sans** « défaut oui » — suivi de `[utilisateur] oui` |
| `steps/cross-repo.md:100` | idem — un transcrit qui **enseigne** l'arrêt |
| `__tests__/mature-skill-coherence.test.js:469` | MAT13 (SKILL-98, D9) **exige** la chaîne `défaut oui` — à réécrire, pas à satisfaire autrement |
| `__tests__/mature-skill-coherence.test.js:2085` | MAT46 utilise `Procéder \?` comme **ancre** pour délimiter le bloc de gabarit d'un test qui porte sur autre chose — à ré-ancrer |

Les deux transcrits d'exemple sont probablement le porteur le plus fort, et ils ne sont
nommés dans aucun des six candidats : corriger le normatif en les laissant montrer
l'arrêt laisserait l'exemple contredire la règle.

### Re-constat du 2026-09-15 (maturation + challenge) — la table ci-dessus est périmée

Moyens, depuis `$HOME/.claude` :
`grep -rn "défaut oui\|Procéder ?" commands/ steps/ __tests__/ rules/ prompts/` ·
`grep -rn "(oui / non" commands/ steps/ __tests__/ rules/ prompts/ agents/` ·
`grep -rn "Récap avant effets de bord" . --include=*.md --include=*.js` ·
`grep -n "l'aval\|son aval" commands/mature.md`.

1. **Une ligne a bougé** : le transcrit du § Cas d'usage est en
   `commands/sdd-run-ticket.md:1770`, pas 1709. Aucun numéro de ligne n'est repris
   comme clause ci-dessous — les porteurs se désignent par leur **section**.
2. **Le porteur le plus dangereux n'était vu par aucun des deux premiers greps** :
   `commands/mature.md`, § Étape 3, dernière phrase — « c'est le **seul point d'arrêt
   bloquant** de ce skill, et il n'a **aucun défaut implicite** — contrairement au
   récap de fin, dont le défaut est « oui » ». La chaîne est coupée par un retour
   ligne et écrite avec des guillemets : ni `grep "défaut oui"` ni `grep "(oui / non"`
   ne la rend. Après ce ticket elle est fausse **deux fois** (le récap n'a plus de
   défaut ; la gate de D2 est un second point d'arrêt bloquant). Voir D10.
3. **Le vocabulaire de l'aval est un porteur à part entière** : `commands/mature.md`
   lignes 236, 375, 540 et 556 prescrivent chacune d'attendre « l'aval du § Récap
   avant effets de bord », et la prose d'ouverture du § Récap (« elles **ne mutent
   rien** tant qu'elle n'a pas eu son **aval** … répondre « non » n'annulerait plus
   rien ») dit la même chose. Sur le chemin nominal, cet aval n'existe plus. Voir D10.
4. **Deux porteurs de prose manquent à la table**, tous deux des **commentaires
   historiques** de fichiers de test citant « le récapitulatif "Procéder ?" » comme
   compte rendu d'un ticket passé (SKILL-111) :
   `__tests__/impl-fix-wiring-coherence.test.js:705` et
   `__tests__/skill-size-ceiling-coherence.test.js:327`. Ils n'assertent **rien**.
   Vus, et laissés (D7).
5. **Deux porteurs du titre `## Récap avant effets de bord` manquent aussi** :
   `commands/reflect.md:312` et `commands/improve-skill.md:185`. Ni l'un ni l'autre
   ne porte « défaut oui » — hors-scope par leur régime, pas par oubli (D8).
6. **La mesure de taille annoncée en première maturation était au mauvais
   instrument.** `PLAFOND_SKILL` compte des **octets UTF-8** (`mesure()` de
   `__tests__/skill-size-ceiling-coherence.test.js` = `Buffer.byteLength`, et un test
   dédié interdit `.length`). Mesuré le 2026-09-15 :
   `Buffer.byteLength(…,'utf8')` = **108398** = `PLAFOND_SKILL` **exactement**.
   La marge est **nulle**, pas 3584. Voir D12.

⚠️ **La dernière phrase du § Problème ci-dessus est fausse pour l'un des deux
transcrits** — voir D5 : `steps/cross-repo.md` est un transcrit **cross-repo**, donc
un cas **anormal** sous la nouvelle règle ; l'arrêt qu'il montre y devient correct, pas
contradictoire. Seul le transcrit same-repo de `commands/sdd-run-ticket.md` contredit
la règle nouvelle.

Jumeau : [SKILL-135](skill-135.md) — même famille (le tour rendu au lieu d'être
exécuté), porteur **différent** et non couvert ici. ⚠️ Il édite le **même** fichier
sous le même plafond à marge nulle : voir D12.

## Décision

### D1 — Deux blocs, deux rôles, dans cet ordre

Le `## Récap avant effets de bord` de `/mature` et le `## Étape 5 — Récap avant
lancement` de `/sdd-run-ticket` portent désormais **deux** blocs de code, **le
bandeau d'abord, la gate ensuite** — l'ordre est décidé ici, pas inféré :

- un **bandeau informatif**, **toujours** rendu, **jamais interrogatif** — il porte
  exactement les champs que porte le gabarit actuel, et ne se ferme sur aucune
  question. L'agent l'émet puis **enchaîne dans le même tour** ;
- une **gate bloquante**, rendue **seulement** si au moins un signal de D2 est
  présent. Elle se ferme sur une question, et l'agent **rend la main**.

Les titres de section ne changent pas : dix assertions les utilisent comme ancre via
`sectionOuEchec(…, 'Récap avant effets de bord')` (constaté le 2026-09-15).

### D2 — La liste des signaux est **fermée et énumérée**, et c'est le **seul** critère

> ⚠️ **Supersédé par SKILL-140** — **borné à la LONGUEUR de la liste `/mature`** :
> elle compte désormais **six** signaux, le sixième étant `(vi) profondeur
> d'escalade` (D5 de specs/skill-140.md, qui le fait rejoindre cette liste
> plutôt que créer un arrêt propre). Reste vivant, intégralement : le principe
> de fermeture (« pas de second critère »), l'égalité d'ensembles, et les cinq
> signaux énumérés ici.

> ⚠️ **Supersédé par SKILL-141** — **borné à la COMPOSITION de la liste
> `/mature`** : `(ii)` `parked/wont`, `(iii)` `escalades hors lot` et `(v)` `lot
> non énuméré` l'ont QUITTÉE. Ils rapportaient un fait que la passe traite de la
> même façon quelle que soit la réponse — leur conduite est fixée par l'Étape 6,
> l'Étape 2 et le § Arguments —, et « oui » n'y achetait rien : la question ne
> pouvait que stopper. Leur fait reste devant l'utilisateur, dans le bandeau ;
> celui de `(v)` y est écrit par la **mention de constitution** de la ligne
> `Lot`, que ce ticket ajoute. Restent armants : `(i)`, `(iv)` et `(vi)`, sans
> renumérotation des labels. Reste vivant, intégralement : le principe de
> fermeture, l'égalité d'ensembles, le ⛔ « pas de second critère » ci-dessous,
> et les conduites que les trois signaux rapportaient — aucune n'est relâchée.

> ⚠️ **Supersédé par SKILL-142** — **borné, encore, à la COMPOSITION de la liste
> `/mature`** : `(vi)` `profondeur d'escalade` l'a QUITTÉE à son tour, de sorte
> que la phrase « Restent armants : `(i)`, `(iv)` et `(vi)` » du bandeau
> ci-dessus ne vaut plus. **Restent armants : `(i)` et `(iv)`**, toujours sans
> renumérotation des labels. ⛔ Aucun arrêt n'est retiré : à profondeur ≥ 2, le
> plancher de dosage de l'Étape 5.5 relève le cas de dosage, donc `(iv)` était
> armé partout où `(vi)` l'était. Reste vivant, intégralement : le principe de
> fermeture, l'égalité d'ensembles, et la conduite que `(vi)` rapportait — le
> régime `## Inventaire` de l'Étape 5 —, qui n'est pas relâchée. ⚠️ Le ⛔ « pas de
> second critère » ci-dessous reste vivant lui aussi, mais son **illustration**
> est supersédée : SKILL-142 (D4) fait porter la clause par la **propriété**
> — marquage et armement sont indépendants —, une instance ne survivant qu'en
> illustration.

> ⚠️ **Supersédé par SKILL-150** — **borné aux deux signaux restants, `(i)` et
> `(iv)`, dans les deux skills** : `(iv)` quitte la liste **sans remplaçant** — le
> dosage de challenge et la revue `none` sont des **décisions** du skill,
> affichées au bandeau, et un autre dosage se demande avant l'invocation (D1 de
> specs/skill-150.md) ; `(i)` change de **prédicat** — il ne s'arme plus sur
> `mode: cross-repo` (un dépôt différent), mais sur un dépôt **deviné** : l'id
> trouvé dans la session **et** dans `$HOME/.claude`, deux dépôts git distincts
> (D2), sous la clé `dépôt ambigu`, dans `/mature` comme dans `/sdd-run-ticket`.
> Reste vivant, intégralement : le principe de fermeture, l'égalité d'ensembles,
> et le ⛔ « pas de second critère » ci-dessous, par sa propriété.

> ⚠️ **Supersédé par SKILL-236** : la gate disparaît des deux skills avec son
> dernier signal — un id ambigu fait échouer `resolve`, relayé comme un
> introuvable ; plus aucune liste de signaux à fermer.

| Skill | Signaux qui arment la gate |
|---|---|
| `/mature` | (i) `mode: cross-repo` · (ii) un ticket du lot en `parked`/`wont` · (iii) des escalades **hors lot** signalées et non traitées · (iv) une **proposition** affichée que l'utilisateur peut override — dosage de challenge (§ Étape 5.5) ou `review none` (§ Étape 6, SKILL-124 D3) · (v) lot **non énuméré par l'utilisateur** (invocation sans argument, § Arguments) |
| `/sdd-run-ticket` § Étape 5 | (i) `mode: cross-repo` — **seul** signal de cette étape |

⛔ **Pas de second critère.** N'écris **jamais**, à côté de cette liste, une règle
visuelle du type « un bandeau dont aucune ligne ne porte `⚠️` ou `⛔` n'est suivi
d'aucune question » : la ligne `Triplet` porte déjà deux variantes marquées `⚠️` qui
n'arment aucun signal (`⚠️ aucun appel`, `⚠️ proposition none` — celle-ci est couverte
par (iv), pas par son pictogramme), et le signal (iii) n'a **aucun** marqueur. Les deux
clauses seraient vraies séparément et fausses ensemble.

**Pourquoi (iv) et (v).** SKILL-124 D3 a explicitement câblé la valeur de `<REVUE>`
sur « n'est pas overridée **par la réponse au § Récap** », et le dosage de challenge
(§ Étape 5.5) dit « tu proposes dans le récap ; l'utilisateur peut **override** ».
Supprimer la question sur le chemin nominal supprimerait le **seul canal** de cet
override : un lot partirait sans challenger et sans relecteur sur une décision que
SKILL-124 avait laissée à l'utilisateur. (v) couvre le cas symétrique : le go donné à
l'invocation portait sur une intention, pas sur un lot — le lot n'existe qu'après
l'Étape 1.

### D3 — La gate n'a **aucun** défaut, dans aucune de ses deux moitiés

`Procéder ? (oui / non)`, sans « défaut oui ». La règle d'arrêt attachée à la gate
s'écrit **positivement** : « réponse `oui` → continuer ; **toute autre réponse, y
compris l'absence de réponse** → arrêter ».

⛔ **Ne pas réécrire « Sinon **continuer** »** sous la gate : c'est un défaut « oui »
sous une autre graphie, et sa justification (« un skill invoqué explicitement ne
redemande pas l'autorisation qu'il vient de recevoir ») est le raisonnement du chemin
**nominal**, pas de l'exception. Elle appartient au bandeau, où elle explique pourquoi
il n'y a **pas** de question — pas à la gate.

### D4 — Renversement assumé de D9 (SKILL-98) : **deux** bandeaus, chacun borné

`specs/skill-98.md` est `shipped` : deux sections y sont supersédées, donc **deux**
bandeaus, à la forme canonique du dépôt (`> ⚠️ **Supersédé par SKILL-134** : …`) :

1. en tête de `### D9 — Triplet posé par l'outil, date jamais inventée, récap avant
   effets` — **borné à sa clause de récap**. ⛔ Cette section porte trois clauses,
   et **deux restent vivantes** (l'appel `mature` par l'outil, le `--date`
   obligatoire), tenues vertes par MAT12 qui se réclame nommément de « SKILL-98,
   D9 » : un bandeau non borné déclarerait périmé un contrat que le dépôt teste
   encore ;
2. sur l'**item 13** du § Tests (« Récap + confirmation à défaut oui »), rendu faux —
   précédent d'un bandeau attaché à un item de liste : `specs/skill-112.md:137`.

Le précédent du dépôt est un bandeau **par section supersédée**, pas un par ticket
(`specs/skill-101.md` en a posé deux sur `specs/skill-99.md`).

**MAT13 est réécrit**, pas supprimé : la mutation-témoin « réintroduire la question
dans le bandeau » doit rester rouge quelque part, et MAT13 est son domicile historique.

### D5 — Les deux transcrits d'exemple ne subissent **pas** le même sort

> ⚠️ **Supersédé par SKILL-139** — **borné au « aucune retouche » du transcrit
> cross-repo** : ce que cette section a tranché — la **présence** de l'arrêt dans
> `steps/cross-repo.md` — **reste vivant**, cross-repo étant bien le seul signal qui
> arme la gate de `/sdd-run-ticket`. Sa **forme**, en revanche, n'a jamais été
> arbitrée ici : le transcrit montrait un bloc unique se fermant sur sa question,
> c'est-à-dire la forme d'avant D1. SKILL-139 le passe aux **deux blocs** (bandeau,
> puis bloc de gate avec son en-tête et sa ligne de signal), question conservée. Le
> sort du transcrit **same-repo**, second tiret ci-dessous, reste vivant lui aussi.

> ⚠️ **Supersédé par SKILL-150** — **borné à la présence de l'arrêt dans le
> transcrit cross-repo**, que le bandeau ci-dessus déclarait encore vivante : un
> id trouvé seulement dans `$HOME/.claude` est une résolution **déterministe**,
> et cross-repo n'arme plus la gate (D2 de specs/skill-150.md). Le transcrit de
> `steps/cross-repo.md` montre donc le bandeau, puis le cycle qui enchaîne — plus
> d'en-tête de gate, de question ni de réponse. Reste vivant : le sort du
> transcrit **same-repo** (second tiret ci-dessous), et le principe qu'un
> transcrit d'exemple enseigne exactement la forme que le skill prescrit.

C'est le point contre-intuitif du ticket, et la raison pour laquelle il porte un test
à assertion **positive** :

- `steps/cross-repo.md`, § « Variante cross-repo » — transcrit d'un lancement
  **cross-repo**, c'est-à-dire du cas que D2 déclare anormal. Il montre
  `Repo … ⚠️ CROSS-REPO` puis `Procéder ? (oui / non)` puis `[utilisateur] oui` :
  sous la règle nouvelle, cet enchaînement est **exact**. ⛔ **Aucune retouche** — et
  surtout pas « par symétrie » avec l'autre transcrit ;
- `commands/sdd-run-ticket.md`, § « Cas d'usage typique » — transcrit **same-repo**,
  donc chemin nominal. La ligne `Procéder ? (oui / non)` et la réplique
  `[utilisateur] oui` **disparaissent** ; `✓ Agent SDD lancé sur ANALYTICS-02S.` suit
  directement le bandeau.

### D6 — MAT46 : le ré-ancrage prévient un **faux vert**, il ne répare pas un rouge

⚠️ **L'ancre de MAT46 ne meurt pas** — constat rejoué au challenge : D3 supprime
`défaut oui`, **pas** `Procéder ?`, qui survit dans le bloc de gate de la même
section. Le motif `/```\n([\s\S]*?Procéder \?[\s\S]*?)\n```/` matche donc encore, mais
sur une fenêtre **élargie** qui traverse la fence fermante du bandeau, la prose
intermédiaire et l'ouverture du bloc de gate. MAT46 resterait vert que le ré-ancrage
ait eu lieu ou non, et `blocDepuisTriplet` (qui s'arrête à la première ligne blanche)
pourrait lire de la prose hors gabarit.

Le ré-ancrage est donc **prescrit et assorti de son propre test** (§ Tests 10), pas
constaté par la suite existante : `gabarit()` doit délimiter le **premier** bloc de
code de la section — celui du bandeau — sans passer par `Procéder ?`. Ses deux
assertions de fond restent **inchangées**. Le commentaire du helper voisin
(`blocDepuisTriplet`, qui décrit son critère comme « la ligne blanche qui sépare le
dernier champ du gabarit de « Procéder ? » ») est réécrit dans le même geste : il
nommerait sinon un repère absent du bandeau. SKILL-124 avait déjà écarté le bornage
par un nombre de lignes figé : même exigence ici.

### D7 — Les deux commentaires historiques de tests sont **vus et laissés**

`__tests__/impl-fix-wiring-coherence.test.js` (Cas 12) et
`__tests__/skill-size-ceiling-coherence.test.js` (entrée datée SKILL-111) citent « le
récapitulatif "Procéder ?" » dans une **narration datée** de ce qu'un ticket passé a
corrigé. Aucune assertion ne lit la chaîne. Les toucher réécrirait un compte rendu.
Ils sont nommés ici pour que le prochain grep ne les relise pas comme des porteurs
oubliés.

### D8 — `/reflect` et `/improve-skill` sont hors-scope **par leur régime**

Leurs `## Récap avant effets de bord` demandent un arbitrage **au cas par cas**
(`promouvoir / ouvrir le ticket / passer ?`, `valider / passer ?`) : la question y est
le **produit** du skill, pas une autorisation redondante, et aucun des deux ne porte
« défaut oui ». D1 ne s'y applique pas.

### D9 — La contradiction « barrière » / « défaut oui » devient **satisfaisable**

Un bandeau non interrogatif **peut** être rendu avant les mutations dans le même
tour : les deux clauses de `commands/mature.md` cessent de s'exclure. C'est ce que ce
ticket livre, et le § Récap doit **l'écrire** — sans cette phrase, le prochain lecteur
réintroduit l'une pour l'autre.

⛔ **Ce ticket ne « ferme » aucun candidat de mémoire.** Il rend la clause
satisfaisable ; il ne garantit pas qu'un agent l'exécute, et ce comportement-là est le
périmètre de [SKILL-135](skill-135.md), dont le défaut constaté est un tour clos
**sans aucun point d'interrogation**. Aucun test de ce ticket ne peut le constater :
tous portent sur le **texte** des fichiers. Limite déclarée, pas trou comblé. La
promotion ou la purge des candidats appartient à `/reflect` ; `memory/` n'est pas
touché ici.

### D10 — Le vocabulaire de **l'aval** est un porteur, au même titre que la question

Retirer la question sans retirer ce qui l'invoque laisse le dépôt prescrire d'attendre
une chose qui n'existe plus — et **MAT15 reste vert**, puisqu'elle n'asserte que la
présence de la chaîne `Récap avant effets de bord` dans les quatre sections mutantes.
Cinq sites, tous dans `commands/mature.md`, plus un dans `commands/sdd-run-ticket.md` :

| Site | Ce qu'il dit aujourd'hui | Ce qu'il doit dire |
|---|---|---|
| § Étape 4, § Étape 5, § Étape 5.5, § Étape 6 (quatre clauses « attendent l'aval ») | « ne mute rien avant l'aval du § Récap » | « ne mute rien avant **le rendu du bandeau**, et avant la réponse à la gate **quand elle est armée** » |
| § Récap, prose d'ouverture | « elles ne mutent rien tant qu'elle n'a pas eu son **aval** … répondre « non » n'annulerait plus rien » | même distinction ; ⚠️ MAT42 exige que « avant la première mutation » **reste** |
| § Étape 3, dernière phrase | « le **seul** point d'arrêt bloquant … contrairement au récap de fin, dont le défaut est « oui » » | l'arbitrage d'escalade reste **sans défaut** ; il n'est plus le *seul* arrêt bloquant, et le récap n'a plus de défaut |
| `commands/sdd-run-ticket.md` § Étape 1.1 | « le récap de l'Étape 5 … **attend une confirmation explicite**, donc aucun changement de repo n'a lieu en silence » | vrai seulement en `cross-repo` ; ⚠️ cette même section admet un `same-repo` **malgré des racines de chemin différentes** (session déjà dans un worktree de `claude-config`), cas où la ligne `Repo` change d'arbre **sans** armer de gate — le dire |

### D11 — Ce qu'« oui » autorise est écrit, signal par signal

Une question sans défaut rend l'indétermination coûteuse. La gate dit donc, pour
chaque signal armé, ce que « oui » fait — en particulier sur un **lot mixte** (des
`maturing` et un `wont`) : « oui » mature les tickets maturables et **laisse** le
`parked`/`wont` en STOP, conformément au régime de l'Étape 6. Il n'autorise jamais à
lever un STOP.

### D12 — Le plafond de `commands/sdd-run-ticket.md` : rehaussement **certain**, partagé

La marge est **nulle** (§ Re-constat 6). Le rehaussement de `PLAFOND_SKILL` n'est donc
pas conditionnel : il est dû **dès le premier octet ajouté**, dans le même commit,
avec son entrée datée et son motif. ⛔ **Aucune valeur nouvelle n'est figée ici** :
elle se re-mesure au commit, **avec `mesure()`**, jamais avec `.length`.

⚠️ **Partagé avec [SKILL-135](skill-135.md)**, qui ajoute des lignes de sortie au même
fichier sous le même plafond. Règle : **le second livré re-mesure**, sur l'état réel
de `main` au moment de son commit ; aucun des deux ne fige une valeur dérivée de
l'état d'avant l'autre.

## Portée

Les porteurs se désignent par leur **section**, jamais par un numéro de ligne (une
ligne a déjà bougé entre l'ouverture du ticket et sa maturation — § Re-constat 1).

1. **`commands/mature.md`, § `## Récap avant effets de bord`** — scinder en bandeau
   puis gate (D1), armée par les **cinq** signaux de D2, question sans défaut (D3),
   sémantique de la réponse écrite (D11), phrase de D9 ajoutée. Le **titre de la
   section ne change pas**. La prose d'ouverture et la clause finale « Réponse
   explicitement `non` ou `n` → **arrêter**. Sinon **continuer** … » sont réécrites
   selon D10 — la seconde n'est **pas** déplacée telle quelle sous la gate (D3).
   > ⚠️ **Supersédé par SKILL-140** — **borné au COMPTE** (« les **cinq**
   > signaux de D2 ») : la gate en compte désormais **six**, le sixième étant
   > `(vi) profondeur d'escalade` (D5 de specs/skill-140.md). Reste vivant, et
   > intégralement : le découpage bandeau/gate, la question sans défaut, la
   > sémantique de la réponse, et le titre de section inchangé.

   > ⚠️ **Supersédé par SKILL-141** — **borné au COMPTE, encore** : `(ii)`
   > `parked/wont`, `(iii)` `escalades hors lot` et `(v)` `lot non énuméré` ont
   > QUITTÉ la liste, qui ne vaut donc ni les **cinq** signaux écrits ici ni les
   > six du bandeau ci-dessus. Aucun de ces trois bandeaux ne fige plus un
   > nombre : le mot-compte se **dérive** des entrées réellement présentes, des
   > deux côtés (skill et test). Reste vivant, et intégralement : le découpage
   > bandeau/gate, la question sans défaut, la sémantique de la réponse, et le
   > titre de section inchangé.

   > ⚠️ **Supersédé par SKILL-142** — **borné à l'APPARTENANCE de `(vi)`**, que
   > les deux bandeaux ci-dessus laissaient intacte en ne corrigeant que le
   > COMPTE : le signal `profondeur d'escalade` a QUITTÉ la liste à son tour, qui
   > ne porte plus que `(i)` et `(iv)`. Le mot-compte, lui, reste **dérivé** —
   > aucun des trois bandeaux n'en fige un, et celui-ci pas davantage. Reste
   > vivant, et intégralement : le découpage bandeau/gate, la question sans
   > défaut, la sémantique de la réponse, et le titre de section inchangé.
2. **`commands/mature.md`, § Étapes 4, 5, 5.5 et 6** — les quatre clauses « attendent
   l'aval du § Récap » (D10).
3. **`commands/mature.md`, § Étape 3, dernière phrase** — « seul point d'arrêt
   bloquant » et « le défaut est « oui » » (D10).
4. **`commands/sdd-run-ticket.md`, § `## Étape 5 — Récap avant lancement`** — même
   geste, avec le **seul** signal `cross-repo` (D2). La prose « ⚠️ La ligne `Repo`
   n'est pas cosmétique … ne saute **jamais** l'Étape 5 » est **scindée** : la partie
   « ne saute jamais l'Étape 5 » reste attachée au **bandeau** (toujours rendu, D1) ;
   la partie « doit passer par cette confirmation » devient la justification de la
   **gate**.
5. **`commands/sdd-run-ticket.md`, § Étape 1.1** — la clause « attend une confirmation
   explicite, donc aucun changement de repo n'a lieu en silence », et le cas
   `same-repo` à racines différentes (D10).
6. **`commands/sdd-run-ticket.md`, § `## Cas d'usage typique`** — retirer la ligne
   `Procéder ? (oui / non)` et la réplique `[utilisateur] oui` du transcrit
   **same-repo** (D5).
7. **`specs/skill-98.md`** — les **deux** bandeaus bornés de D4. ⚠️ Contrairement au
   cas fondateur de la portée conventionnelle (`rules/maturation.md`), le bandeau est
   ici **dans** le § Portée : sa **borne** (ne superséder que la clause de récap, pas
   les deux clauses vivantes de la section) et son **dédoublement** sont des décisions
   de portée, pas un geste sans latitude.
8. **`__tests__/mature-skill-coherence.test.js`** — réécrire **MAT13** (D4) ;
   ré-ancrer `gabarit()` et réécrire le commentaire de critère de `blocDepuisTriplet`
   pour **MAT46** (D6). Aucun autre `describe` de ce fichier n'est touché.
9. **`__tests__/recap-bandeau-gate-coherence.test.js`** — **fichier neuf**, nommé
   d'après son sujet (le régime bandeau/gate partagé par deux skills), jamais d'après
   ce ticket. Il porte les cas 1 à 9 et 11 du § Tests. ⚠️ S'il asserte le bandeau de
   supersession (cas 11), il **importe** `__tests__/helpers/bandeau-supersession.js`
   et n'écrit **aucune** regex locale sur `Supersédé par` — et il est **ajouté à
   `FICHIERS_MIGRES`** de `Q1` (`__tests__/commands-shape-coherence.test.js`), sans
   quoi la migration que Q1 garde serait vraie sur quatre fichiers et fausse sur le
   cinquième.
10. **`__tests__/skill-size-ceiling-coherence.test.js`** — rehausser `PLAFOND_SKILL`
    (D12), **certain**, avec son entrée datée et son motif. Rehausser un plafond
    **reste dans le § Portée** : la condition 3 de la portée conventionnelle ne tient
    pas (scinder, réduire ou escalader sont des alternatives réelles).
11. **Le numéro `MAT` d'une assertion ajoutée** à `mature-skill-coherence.test.js`,
    s'il en faut un, est le **prochain libre constaté au moment d'implémenter** —
    `grep -o "MAT[0-9]\+" __tests__/mature-skill-coherence.test.js | sort -u -V | tail -1`.
    Plus haut constaté le 2026-09-15 : **MAT55** ; une session voisine peut avoir pris
    la suite. Le § Tests est écrit pour **ne pas** en réclamer : ses cas neufs vivent
    dans le fichier neuf.

## Hors-scope

- **`steps/cross-repo.md`** — aucune retouche (D5). C'est un **hors-scope actif** :
  le § Tests 6 l'asserte positivement, parce que le geste le plus probable d'un
  implémenteur pressé est de « nettoyer » les deux transcrits ensemble.
  > ⚠️ **Supersédé par SKILL-139** — **borné à cette puce** : le fichier **est**
  > retouché, sa forme passant aux deux blocs (voir le bandeau de D5). Ce qui reste
  > vivant : le caractère **actif** du hors-scope — le § Tests 6 asserte toujours
  > positivement, et il asserte désormais la **forme** en plus de la présence. Les
  > autres puces de ce § ne sont pas visées.
- **`commands/reflect.md`** et **`commands/improve-skill.md`** — aucune retouche (D8),
  assertées positivement au § Tests 7.
- **Les deux commentaires historiques de tests** (D7) — aucune retouche.
- **`specs/**`** hors les deux bandeaus de D4 — comptes rendus datés.
- **`memory/`** — aucun candidat promu ni purgé ici (D9) ; c'est `/reflect` qui en
  dispose.
- **[SKILL-135](skill-135.md)** — même famille, porteur différent. Non couvert, sauf
  le plafond partagé de D12.
- **Les gates de l'Étape 4 de `/sdd-run-ticket`** (`Lancer quand même ? (oui / non)`,
  dépendance non livrée ou introuvable) — déjà conditionnelles et déjà sans défaut.
  Elles sont le **précédent** dont D1 généralise la forme : inchangées.
- **La confirmation de l'Étape 1.5 de `/sdd-run-ticket`** (`| wip | ⚠️ déjà démarré —
  **demander confirmation** |`) — troisième famille de gate du fichier, **délibérément
  non touchée** : elle est déjà conditionnelle et sans défaut, comme celles de
  l'Étape 4. Nommée ici parce que l'exempter sans le dire inviterait l'implémenteur à
  trancher seul sur la seule des trois familles qui ne serait pas arbitrée.

## Tests

> ⚠️ **Supersédé par SKILL-150** — **borné aux cas 3, 6 et 8, et à la
> composition de la liste du cas 2** : `(iv)` a quitté la gate de `/mature` sans
> remplaçant (D1 de specs/skill-150.md), et `(i)` ne s'arme plus sur cross-repo
> mais sur un dépôt **deviné**, sous la clé `dépôt ambigu` (D2). La gate de
> `/sdd-run-ticket` vaut donc exactement `{dépôt ambigu}` (cas 3) ; le transcrit
> cross-repo ne **conserve plus** l'arrêt — bandeau, puis enchaînement du cycle
> (cas 6) ; la confirmation de l'Étape 1.1 est conditionnée à `ambiguous`, plus
> au mode (cas 8, sa dernière phrase). Reste vivant : l'égalité d'ensembles du
> cas 2, et les cas 1, 4, 5, 7, 9, 10 et 11.

> ⚠️ **Supersédé par SKILL-236** : cas 2, 3 et 8 — plus de gate dans aucun des
> deux skills (R2 retiré, R3 réduit au bandeau), et plus de confirmation à
> l'Étape 1.1 : `resolve` échoue sur un id ambigu.

Cas 1 à 9 et 11 dans le fichier neuf `__tests__/recap-bandeau-gate-coherence.test.js` ;
cas 10 dans `__tests__/mature-skill-coherence.test.js`. Chaque cas nomme sa
**mutation-témoin** — la retouche **du fichier qu'il lit**, rejouée et non seulement
décrite, qui doit faire virer **ce cas-là** au rouge.

1. **Le bandeau de `/mature` ne porte aucune interrogation.** Le **premier** bloc de
   code du § `Récap avant effets de bord` de `commands/mature.md` ne contient ni
   `Procéder ?` ni aucune ligne finissant par `?`.
   ⚠️ Mutation-témoin : réintroduire `Procéder ? (oui / non — défaut oui)` dans ce
   premier bloc → rouge.
2. **La gate de `/mature` existe, et sa liste de signaux est EXHAUSTIVE.** La section
   porte un **second** bloc de code ; il nomme les **cinq** signaux de D2 ; et il
   n'en nomme **aucun autre** — l'assertion porte sur l'égalité des ensembles, pas
   sur la présence.
   ⚠️ Deux mutations-témoins, la seconde étant celle qui manquait : retirer l'un des
   cinq signaux → rouge ; **ajouter** un sixième signal non prévu par D2 → rouge.
   > ⚠️ **Supersédé par SKILL-140** — **borné au COMPTE** (« cinq », et la
   > mutation-témoin qui vise « un sixième signal ») : la liste en compte
   > désormais six, le sixième étant prévu par D5 de specs/skill-140.md. R2 vise
   > désormais **six** signaux et sa seconde mutation-témoin un **septième**.
   > Reste vivant : l'égalité des ensembles, et la première mutation-témoin
   > (retirer l'un des signaux → rouge), que SKILL-140 ne relâche pas.

   > ⚠️ **Supersédé par SKILL-141** — **borné au COMPTE, encore** : `(ii)`,
   > `(iii)` et `(v)` ont QUITTÉ la liste. R2 ne vise plus aucun compte écrit à
   > la main : le mot-compte de son titre est **dérivé** de `SIGNAUX_MATURE`, et
   > sa seconde mutation-témoin vise le signal **suivant**, quel que soit le
   > nombre présent. Reste vivant : l'égalité des ensembles, et la première
   > mutation-témoin (retirer l'un des signaux → rouge), qu'aucun des deux
   > tickets ne relâche.
3. **Mêmes deux cas pour `commands/sdd-run-ticket.md`, § `Étape 5 — Récap avant
   lancement`** : premier bloc sans interrogation · gate présente dont la liste vaut
   **exactement** `{CROSS-REPO}`.
   ⚠️ Mutations-témoins, **dans ce fichier-là** : réintroduire `Procéder ?` dans le
   premier bloc → rouge ; ajouter « ou statut `wip` » au bloc de gate → rouge.
4. **Plus aucun défaut, ni en chaîne ni en sémantique.** Dans les deux sections
   ci-dessus : ni `défaut oui`, ni `Sinon continuer`, ni `Sinon **continuer**` (D3).
   ⛔ Bornée **à ces deux sections** : ce ticket décide du régime de ces deux récaps,
   pas d'un interdit transverse sur `commands/` que nulle Décision ne porte, et que
   `/reflect` ou un skill neuf pourrait légitimement vouloir franchir un jour.
   ⚠️ Mutation-témoin : réécrire « Sinon **continuer** » sous la gate de `/mature`
   → rouge — c'est la mutation que le cas 8 de la première maturation, borné à la
   chaîne `défaut oui`, laissait passer.
5. **Le transcrit same-repo ne montre plus l'arrêt.** Borné par la **section**
   `## Cas d'usage typique` → `### Variante cross-repo` (le même découpage que
   `__tests__/escalation-wiring-coherence.test.js` applique déjà à ce transcrit), et
   **jamais** par la chaîne `← même repo que la session`, qui apparaît **deux** fois
   dans le fichier (l. 375, gabarit de l'Étape 5 ; l. 1766, le transcrit visé) : un
   test ancré dessus lirait le bandeau de l'Étape 5, déjà vert par le cas 3, sans
   jamais regarder le transcrit. La section ne contient ni `Procéder ?` ni
   `[utilisateur] oui`.
   ⚠️ Mutation-témoin : remettre `Procéder ? (oui / non)` dans **cette section** → rouge.
6. **Le transcrit cross-repo, lui, CONSERVE l'arrêt.** `steps/cross-repo.md`,
   § « Variante cross-repo », contient toujours `⚠️ CROSS-REPO`,
   `Procéder ? (oui / non)` et `[utilisateur] oui`, **dans cet ordre** (D5).
   ⚠️ Mutation-témoin : retirer la ligne `Procéder ? (oui / non)` de ce fichier →
   rouge. C'est l'assertion qui empêche le nettoyage par symétrie.
   > ⚠️ **Supersédé par SKILL-139** — **borné à ce que cet item asserte**, c'est-à-dire
   > la seule **présence** de trois ancres. R6 asserte désormais la **forme** : bandeau,
   > puis en-tête de gate, puis ligne de signal, puis question, puis réponse — cinq
   > ancres, dans cet ordre. Reste vivant : la mutation-témoin citée ici (retirer la
   > question → rouge), que SKILL-139 ne relâche pas.
7. **`/reflect` et `/improve-skill` gardent leur régime au cas par cas** (D8), assertion
   **bornée à leur section** `## Récap avant effets de bord` : la locution
   `au cas par cas` y apparaît, et `défaut oui` n'y apparaît pas. ⛔ Pas de lecture du
   fichier entier : `au cas par cas` existe **sept** fois dans `commands/reflect.md`,
   dont **une seule** dans la section — un test non borné resterait vert après
   suppression de celle-là.
   ⚠️ Mutation-témoin : retirer « au cas par cas » **de la section** de
   `commands/reflect.md` → rouge.
8. **Le vocabulaire de l'aval a suivi la question** (D10). Dans `commands/mature.md` :
   aucune clause ne prescrit plus d'attendre « l'aval » de façon **inconditionnelle** —
   chacun des cinq sites distingue le **rendu du bandeau** de la **réponse à la gate
   quand elle est armée** ; et la dernière phrase du § Étape 3 ne dit plus « seul point
   d'arrêt bloquant » ni « le défaut est « oui » ». Dans
   `commands/sdd-run-ticket.md` § Étape 1.1 : la clause de confirmation est
   conditionnée au mode.
   ⚠️ Mutation-témoin : restaurer « avant l'aval du § Récap avant effets de bord » sec
   à l'Étape 4 de `/mature` → rouge. C'est le cas qui manquait entièrement à la
   première maturation, et que MAT15 ne peut pas porter (elle n'asserte qu'une
   présence de chaîne).
9. **La phrase de D9 est présente** dans le § Récap de `commands/mature.md` : la
   section dit que le bandeau, n'étant pas interrogatif, est rendu **avant** les
   mutations **dans le même tour**. Sans assertion, le seul garde-fou contre la
   récidive n=3 serait de la prose.
   ⚠️ Mutation-témoin : retirer la phrase → rouge.
10. **MAT46 lit le bandeau, pas une fenêtre élargie** (D6) — dans
    `__tests__/mature-skill-coherence.test.js`. Le helper `gabarit()` délimite le
    **premier** bloc de code de la section sans passer par `Procéder ?` ; ses deux
    assertions de fond restent vertes **inchangées**.
    ⚠️ Mutation-témoin, spécifique et nouvelle : insérer une ligne
    `Triplet : … | none — motif …` dans le bloc de **gate** (second bloc) et la retirer
    du bandeau → rouge. Sous l'ancienne ancre, cette mutation passait au **vert**,
    la fenêtre couvrant les deux blocs : c'est le faux vert que D6 prévient, et la
    preuve que le ré-ancrage a réellement eu lieu.
11. **Les deux bandeaus de supersession sont posés et bornés** (D4), via
    `estBandeauDe` du helper partagé — jamais une regex locale (Q1). `specs/skill-98.md`
    porte un bandeau en tête de `### D9` **et** un sur l'item 13 du § Tests ; le
    premier **borne** ce qu'il supersède (il ne déclare pas périmées les clauses
    `mature`/`--date` que MAT12 tient vertes).
    ⚠️ Mutation-témoin : retirer l'un des deux bandeaus → rouge. Le dépôt a déjà écrit
    que « un bandeau oublié ne rougit **nulle part** » (`specs/skill-125.md`), et MAT43
    / MAT48 sont les précédents qui l'assertent.

**Non-régression — ce qui reste vert, nommément, et ce que ce ticket invalide.**

- **Dans `mature-skill-coherence.test.js`**, restent verts **sans retouche**, tous
  lisant la section par son **titre** que ce ticket ne change pas : **MAT15, MAT19,
  MAT21, MAT39, MAT40, MAT42, MAT53**. ⚠️ MAT15 et MAT42 restent verts **par la
  largeur de leur motif**, pas parce que le ticket les épargne : MAT15 n'asserte
  qu'une présence de chaîne (d'où le cas 8), MAT42 exige que « avant la première
  mutation » **reste** dans la section (d'où la contrainte de D10).
- **Gardiens hors de ce fichier**, constatés le 2026-09-15 et à re-jouer :
  `escalation-wiring-coherence.test.js` (borne `## Cas d'usage typique` →
  `### Variante cross-repo`, et asserte `Constat d'orchestrateur : aucun` **dans** le
  transcrit que le cas 5 édite) · `commands-shape-coherence.test.js` (l'avertissement
  ⛔ de `steps/cross-repo.md` « l'Étape 5.7 ne s'EXÉCUTE qu'après la confirmation de
  l'Étape 5 » — reste vrai, puisque cross-repo **est** le cas qui arme la gate ; et
  `Q1`, qu'il faut étendre, § Portée 9) · `desuivi-only-exception-coherence.test.js`
  et `send-commit-message-coherence.test.js`, tous deux bornés sur des sections que ce
  ticket ne touche pas.
- **Invalidé et réécrit ici** : **MAT13** seul. **MAT46 n'est pas invalidé** : son
  ancre survit — c'est un **faux vert**, pas un rouge, que le cas 10 ferme (D6).
- **Rendu faux et laissé sous bandeau** : `specs/skill-98.md` § D9 (clause de récap
  seule) et son § Tests 13.

## Vérification

Depuis la racine du worktree du ticket (`claude-config-wt/skill-134`) — ce dépôt monte
ses worktrees **hors** de son arborescence et gitignore `node_modules/` : le constat
d'environnement précède l'installation (`prompts/impl-cross.md`, § Étape 0.5).

1. **Environnement — constater, pas présumer** :
   ```bash
   node -e "console.log(require.resolve('vitest/package.json'))"
   ```
   Échec (`MODULE_NOT_FOUND`) → `npm install` dans **ce** worktree, puis rejouer.
   Succès → ne rien installer.

2. **Suite complète verte** :
   ```bash
   npm test
   ```
   `vitest run` (seul script de `package.json`, constaté le 2026-09-15). ⚠️ Les cas
   touchent quatre fichiers de test (le fichier neuf, `mature-skill-coherence`,
   `skill-size-ceiling-coherence`, `commands-shape-coherence`) : aucun run ciblé ne
   les couvre tous, la suite complète est le seul verdict.

3. **Le plafond, re-mesuré au BON instrument** (D12) — le rehaussement est **dû** :
   ```bash
   node -e "const m=s=>Buffer.byteLength(s.replace(/\r\n/g,'\n'),'utf8');console.log(m(require('fs').readFileSync('commands/sdd-run-ticket.md','utf8')))"
   grep -n "^const PLAFOND_SKILL" __tests__/skill-size-ceiling-coherence.test.js
   ```
   ⛔ Ne **jamais** comparer `.length` à `PLAFOND_SKILL` : le fichier de plafond porte
   un test dédié contre cette confusion (« compte des OCTETS UTF-8, pas des unités de
   code »), et c'est l'erreur qu'a faite la première maturation de ce ticket.

4. **Le transcrit cross-repo est intact** — doit rendre **une** ligne :
   ```bash
   grep -n "Procéder ? (oui / non)" steps/cross-repo.md
   ```

5. **Les ancres de section ont survécu** — un titre `##`, pas une locution : chaque
   commande doit rendre **exactement une** ligne :
   ```bash
   grep -n "^## Récap avant effets de bord$" commands/mature.md commands/reflect.md commands/improve-skill.md
   grep -n "^## Étape 5 — Récap avant lancement$" commands/sdd-run-ticket.md
   ```
   ⛔ Pas de `grep -c` sur la locution nue : elle apparaît **cinq** fois dans
   `commands/mature.md` dont une seule comme titre — un compte ≥ 1 se lirait « ancre
   survivante » alors que les dix assertions de D1 seraient mortes.

6. **Les deux bandeaus sont posés** — doit rendre **deux** lignes :
   ```bash
   grep -n "Supersédé par SKILL-134" specs/skill-98.md
   ```

7. **Le vocabulaire de l'aval a suivi** (D10) — inspection, pas comptage : les quatre
   sites ci-dessous doivent tous distinguer bandeau et gate.
   ```bash
   grep -n "l'aval\|son aval\|point d'arrêt bloquant" commands/mature.md
   grep -n "confirmation explicite" commands/sdd-run-ticket.md
   ```

⚠️ **Lecture des verdicts `grep`** : un `grep` qui ne trouve rien sort en **code 1**.
Aux points 4, 5 et 6, où l'attendu est « au moins une ligne », le code 1 est l'échec.
Aucun point de cette section n'attend zéro ligne — ce dépôt a déjà payé la confusion
« exit 1 ≠ échec de cohérence ».

## Challenge

Deux challengers vierges (cas 2 du dosage : archi séparée · sceptique séparée), lancés
le 2026-09-15 sur la première rédaction de cette spec. Chaque objection a une issue
écrite ; celles marquées **révisée** ont modifié le texte ci-dessus.

### Objections retenues — mesure et instruments

- **archi + sceptique · § Portée / § Vérification · la marge de `PLAFOND_SKILL` est
  mesurée en unités de code UTF-16, pas en octets UTF-8 — la marge réelle est nulle,
  pas 3584.** → **Révisée** (D12, § Re-constat 6, § Vérification 3). Re-mesuré
  moi-même avant d'arbitrer : `Buffer.byteLength` = 108398 = `PLAFOND_SKILL`
  exactement. Le rehaussement passe de « conditionnel, vraisemblablement inutile » à
  **certain**. C'est l'objection la plus lourde de la passe, et les deux challengers
  l'ont trouvée indépendamment — mais c'est la re-mesure, pas leur convergence, qui la
  fonde.
- **sceptique · § Vérification 6 · la commande citée rejoue l'instrument faux.**
  → **Révisée** : § Vérification 3 utilise `Buffer.byteLength` et interdit `.length`.

### Objections retenues — porteurs non vus par le re-constat

- **archi · § Portée · `commands/mature.md` § Étape 3 (« seul point d'arrêt bloquant …
  le défaut est « oui » ») est un troisième porteur normatif, invisible aux deux greps
  du re-constat (chaîne coupée par un retour ligne, guillemets).** → **Révisée**
  (D10, § Portée 3, § Tests 8). Vérifié sur le fichier. C'est le contrôle 1 de
  `rules/maturation.md` que le re-constat croyait avoir rejoué.
- **archi + sceptique · § Portée · les quatre clauses « attendent l'aval du § Récap »
  (Étapes 4, 5, 5.5, 6) deviennent fausses et ne sont pas dans la portée ; MAT15 les
  laisse vertes.** → **Révisée** (D10, § Portée 2, § Tests 8). `grep -n "l'aval"`
  rend bien quatre lignes.
- **archi + sceptique · § Portée · la prose d'ouverture du § Récap porte le même
  contresens, hors du bloc de code que le cas 1 borne.** → **Révisée** (D10, § Portée 1).
- **archi · § Portée · `commands/sdd-run-ticket.md` § Étape 1.1 affirme qu'aucun
  changement de repo n'a lieu en silence, et admet un `same-repo` à racines
  différentes.** → **Révisée** (D10, § Portée 5). Vérifié : la clause existe, et le
  cas `same-repo` malgré des chemins distincts y est écrit.

### Objections retenues — conception

- **archi · D1/D2 · supprimer la question sur le chemin nominal supprime le seul canal
  d'override du dosage de challenge et de la proposition `review none` (SKILL-124
  D3).** → **Révisée** : signal (iv) de D2. Objection la plus structurante de la
  passe — sans elle, le ticket cassait silencieusement un câblage décidé deux tickets
  plus tôt.
- **archi · D1 · le veto pré-mutation disparaît alors que le go portait sur une
  intention, pas sur un lot (« mature la première vague » → 9 tickets).** →
  **Révisée** : signal (v) de D2 (lot non énuméré par l'utilisateur).
- **archi · D2 · deux critères pour la même frontière — liste fermée vs « aucune ligne
  ne porte ⚠️/⛔ », vrais séparément, faux ensemble.** → **Révisée** : le critère
  visuel est **supprimé et nommément interdit** dans D2.
- **archi · D3 · « Sinon continuer » replacé sous la gate réintroduit le défaut sous
  une autre graphie.** → **Révisée** (D3, § Tests 4). La règle d'arrêt s'écrit
  désormais positivement.
- **archi · D2/D11 · la sémantique d'« oui » n'est définie pour aucun signal, et elle
  est indéterminée sur un lot mixte.** → **Révisée** : D11, neuve.
- **archi · D1 · l'ordre bandeau/gate est figé par le cas 1 mais décidé nulle part.**
  → **Révisée** : D1 le décide explicitement.
- **archi + sceptique · D4 · le bandeau supersède une section dont deux clauses
  restent vivantes (MAT12), et § Tests 13 est une seconde section non marquée.** →
  **Révisée** : D4 prescrit **deux** bandeaus, le premier **borné**. Précédents
  vérifiés : `specs/skill-101.md` (deux bandeaus sur skill-99), `specs/skill-112.md`
  (bandeau sur un item de liste).

### Objections retenues — tests

- **archi + sceptique · Tests 2/4 · une assertion de présence ne teste pas la
  fermeture de la liste, et la mutation-témoin du cas 4 mutait le mauvais fichier.**
  → **Révisée** : cas 2 et 3 assertent l'**égalité des ensembles**, chacun avec deux
  mutations-témoins dans **son** fichier.
- **archi + sceptique · Tests 10 · la prémisse « l'ancre de MAT46 meurt » est fausse :
  `Procéder ?` survit dans le bloc de gate, la fenêtre s'élargit, MAT46 reste vert
  quoi qu'il arrive.** → **Révisée** : D6 réécrit (faux vert, pas rouge), et le cas 10
  reçoit une mutation-témoin **propre** qui distingue les deux ancres.
- **archi · Tests 10 · le commentaire de critère de `blocDepuisTriplet` nomme l'ancre
  supprimée et n'est pas dans la portée.** → **Révisée** (§ Portée 8).
- **archi + sceptique · Tests 5 · l'ancre `← même repo que la session` n'est pas unique
  (deux occurrences).** → **Révisée** : le cas 5 borne par la **section**, sur le
  découpage qu'`escalation-wiring-coherence.test.js` applique déjà.
- **sceptique · Tests 7 · le cas n'est pas borné à la section chez `/reflect`
  (`au cas par cas` ×7).** → **Révisée** : bornage explicite. Vérifié : 7 occurrences,
  une seule dans la section.
- **archi + sceptique · Tests · aucun cas n'asserte les bandeaus de supersession,
  contre les précédents MAT43/MAT48 ; et le helper `estBandeauDe` est imposé par Q1.**
  → **Révisée** : cas 11 neuf, via le helper ; le fichier neuf entre dans
  `FICHIERS_MIGRES` (§ Portée 9).
- **archi · Tests · la phrase de D9 n'a aucun cas de test alors que D9 la dit
  essentielle.** → **Révisée** : cas 9 neuf.
- **sceptique · Tests 3 · absorbé par le cas 8 (aucune mutation ne rougit l'un sans
  l'autre).** → **Révisée** : fusionnés dans le cas 4 actuel.
- **sceptique · Tests 8 · le cas généralisait D3 en interdit transverse sur
  `commands/` que nulle Décision ne portait.** → **Révisée** : le cas 4 est **borné
  aux deux sections visées**.
- **archi + sceptique · Tests · la liste de non-régression se dit exhaustive mais n'a
  été construite que sur un fichier ; quatre gardiens hors de lui bornent sur les
  sections éditées.** → **Révisée** : les quatre sont nommés, vérifiés un par un, et
  le § Non-régression dit désormais **pourquoi** MAT15 et MAT42 restent verts (largeur
  de motif, pas épargne).
- **sceptique · Vérification · aucune commande ne constate le risque de D10.** →
  **Révisée** : § Vérification 7.
- **archi · Vérification 5 · `grep -c` sur la locution ne vérifie pas ce qu'il
  annonce.** → **Révisée** : ancrage sur `^## `, attendu « exactement une ligne ».
- **sceptique · Vérification 3 · un `grep` qui réussit en rendant zéro sort en code
  1.** → **Révisée** autrement : la Vérification n'attend **plus** zéro ligne nulle
  part (l'ancien cas 3 est devenu une assertion de test), et la note de lecture des
  verdicts est ajoutée en fin de section.

### Objections retenues — hors-scope et lot

- **sceptique · Hors-scope · l'Étape 1.5 de `/sdd-run-ticket` est une troisième
  famille de gate, ni signal ni hors-scope nommé.** → **Révisée** : nommée au
  § Hors-scope.
- **archi + sceptique · lot · collision de plafond avec SKILL-135 sur le même fichier
  à marge nulle.** → **Révisée** : D12 pose la règle « le second livré re-mesure », et
  le § Problème renvoie au jumeau sur ce point.
- **sceptique · D9 · le ticket annonce fermer un candidat n=3 alors que le fichier
  enregistre n=2, sans aucun geste, et se déclare hors de `memory/`.** → **Révisée** :
  D9 ne « ferme » plus rien — il rend la clause satisfaisable, et renvoie à `/reflect`.

### Objections défendues

- **sceptique · D1 · « l'agent enchaîne dans le même tour » est précisément ce que
  SKILL-135 documente comme non fiable ; aucun test du lot ne peut le constater.** →
  **Défendue, avec la limite écrite.** L'objection est juste sur le fond : ce ticket
  livre du **texte**, et aucune assertion de prose ne garantit un comportement
  d'agent. Mais y répondre ici serait absorber SKILL-135, dont c'est tout le
  périmètre. D9 porte désormais cette limite explicitement (« ce ticket ne ferme
  aucun candidat ; il rend la clause satisfaisable ») plutôt que de promettre une
  fermeture que rien ne constate.
- **archi · § Hors-scope · trois « rien à signaler » (steps/cross-repo, reflect,
  improve-skill, § Vérification 1/2/4/7) et **sceptique** · D1/D6 (survie des ancres,
  compte de dix assertions, `section()` ne coupe que sur `^## `).** → **Sans issue à
  écrire** : ce sont des confirmations, pas des objections. Conservées ici parce que
  « rien à signaler » est une information — elles attestent que les hors-scope actifs
  du ticket et l'arithmétique de D1 ont été vérifiés par un tiers vierge.

## Escalades (D10)

### E1 (finding 1) — le signal (iv) de D2 est armé à chaque passe : le chemin nominal sans question est inatteignable dans `/mature`
→ Traitée par SKILL-139 (2026-09-18).

**Ce que la gate a trouvé.** Les **trois** relecteurs l'ont remonté indépendamment
(uniques 1 et 2 de la liste agrégée). D2 pose le signal (iv) — « une **proposition**
affichée que l'utilisateur peut override — dosage de challenge (§ Étape 5.5) ou
`review none` (§ Étape 6) ». Or la ligne `Challenge : cas <0|1|2|3> → <n>
challenger(s) vierge(s)` est un champ **inconditionnel** du gabarit du bandeau
(`commands/mature.md`, § Récap avant effets de bord), et le § Portée 1 de cette spec
le gèle explicitement (« il porte exactement les champs que porte le gabarit
actuel »). Le tableau de dosage de l'Étape 5.5 rend toujours un cas, cas 0 compris :
la proposition est donc **affichée à toutes les passes**, (iv) est armé à toutes les
passes, et la gate est rendue à 100 % des invocations de `/mature`.

Deux clauses du fichier livré sont alors vraies séparément et fausses ensemble —
« aucun signal → aucune question, le chemin est nominal » et « afficher cette
proposition arme la gate ». C'est le motif que D2 interdit nommément deux paragraphes
plus haut, rouvert par D2 lui-même.

Conséquence : la friction que ce ticket existe pour supprimer
(`recap-defaut-oui-traite-comme-bloquant`, n=4) resterait **intacte** pour `/mature`,
et le § Problème (« Sur le chemin nominal il n'y a plus de question du tout »)
serait faux du skill qu'il vise en premier.

**Pourquoi l'implémenteur ne pouvait pas le corriger.** Les deux issues sont des
décisions de *quoi*. D2 se déclare « liste **fermée et énumérée** » et a été arbitrée
au challenge de la maturation, contre une objection nommée (« supprimer la question
sur le chemin nominal supprimerait le **seul canal** de cet override », câblage de
SKILL-124 D3) : borner (iv) revient à rouvrir cet arbitrage, l'élargir revient à
renoncer au régime que le § Problème promet. Aucun test ne peut départager — le cas
R2 vérifie l'**égalité des ensembles** de signaux, jamais leur **atteignabilité**.

**Issues possibles, non tranchées.**

- **(a) Borner (iv)** — n'armer la gate que lorsque la proposition **s'écarte** de ce
  que l'utilisateur a demandé, ou seulement pour `review none` (dont SKILL-124 D3
  câble nommément la sémantique sur la réponse au récap), en laissant le dosage de
  challenge s'appliquer sans question. Coût : le canal d'override du dosage
  disparaît, ce que le challenge avait refusé.
- **(b) Assumer que la gate de `/mature` est armée à chaque passe** — et écrire que
  le régime « bandeau seul, sans question » ne vaut que pour `/sdd-run-ticket`. Coût :
  le ticket ne ferme sa friction que sur un des deux skills, et son titre devient
  trompeur pour l'autre.
- **(c) Rendre la ligne `Challenge` conditionnelle** dans le bandeau — ne l'afficher
  qu'au-delà du cas 0. Coût : touche un champ que le § Portée 1 gèle, et prive
  l'utilisateur de l'information « aucun challenger n'a été lancé ».

**Diagnostic de méthode (`rules/maturation.md`) : contrôle 3.** « Énumérer les
branches et les régimes du mécanisme touché. Une portée qui touche un prédicat, un
dosage ou une machine à états doit dire ce qu'elle fait de **chacun** de ses cas — pas
seulement de celui qui a motivé le ticket. » Le mécanisme touché est le **prédicat
d'armement de la gate** ; (iv) a été ajouté en pensant au seul cas qui l'a motivé
(l'utilisateur veut overrider), sans dérouler ce qu'il fait du cas 0, où la
proposition est affichée et où personne ne veut rien overrider. La question
« la ligne `Challenge` est-elle affichée en cas 0 ? » n'a jamais été posée.

---

### E1 (finding 3) — le transcrit cross-repo, verrouillé en hors-scope actif, montre désormais une forme de récap que D1 interdit
→ Traitée par SKILL-139 (2026-09-18).

**Ce que la gate a trouvé.** Remonté par le relecteur d'axe 2 (unique 3 de la liste
agrégée). `steps/cross-repo.md`, § « Variante cross-repo », montre un récap dont le
**bloc unique** se ferme sur `Procéder ? (oui / non)` : bandeau et question dans le
même bloc, sans en-tête de gate ni ligne de signal. Le gabarit neuf de l'Étape 5 de
`commands/sdd-run-ticket.md` exige au contraire **deux** blocs — bandeau non
interrogatif, puis un bloc de gate ouvert par `⛔ Gate — n'affiche QUE les signaux
réellement armés :` et sa ligne `(i) cross-repo — …`.

L'Étape 4.5 de `commands/sdd-run-ticket.md` fait lire `steps/cross-repo.md` **EN
ENTIER** juste avant l'Étape 5. L'agent cross-repo lit donc, immédiatement avant
d'émettre son récap, un exemple de la forme même que les cas R1 et R3 rougissent des
deux côtés — et c'est le **seul** mode où la gate mord réellement.

**Pourquoi l'implémenteur ne pouvait pas le corriger.** Le § Hors-scope de cette spec
déclare `steps/cross-repo.md` « **aucune retouche** (D5) … et surtout pas « par
symétrie » », et le § Tests 6 le **verrouille positivement** (le cas R6 rougit si la
ligne disparaît). Éditer ce fichier reviendrait à violer un hors-scope actif que la
spec a écrit exprès pour empêcher ce geste-là.

D5 n'a arbitré que la **présence** de l'arrêt dans ce transcrit — « l'arrêt qu'il
montre y devient correct, pas contradictoire » — et cette phrase reste vraie. Ce que
D5 n'a jamais arbitré, c'est la **forme** de ce récap, que D1 change. Trancher, c'est
élargir la portée : une décision de *quoi*.

**Issues possibles, non tranchées.**

- **(a) Élargir la portée** — mettre à jour le transcrit de `steps/cross-repo.md` pour
  qu'il montre les deux blocs, en conservant sa question (le cas cross-repo arme
  bien la gate), et amender D5, le § Hors-scope et le cas R6 en conséquence. Coût :
  R6 doit être réécrit pour asserter la **forme** et non plus la seule présence ;
  un hors-scope déclaré est levé en cours de cycle.
- **(b) Laisser le transcrit tel quel** et écrire dans D5 que la forme de l'exemple
  est périmée et sans autorité, le gabarit de l'Étape 5 faisant seul foi. Coût : le
  dépôt livre sciemment un exemple faux, lu en entier par chaque agent cross-repo
  juste avant le geste qu'il illustre.
- **(c) Retirer le récap du transcrit** et n'y laisser que l'enchaînement qui suit.
  Coût : le seul exemple d'une gate réellement armée disparaît du corpus.

**Diagnostic de méthode (`rules/maturation.md`) : contrôle 2.** « Dérouler l'effet de
bord du geste prescrit. Pour chaque geste : qu'est-ce qui référence ce que j'insère,
déplace ou supprime ? » Le geste prescrit — scinder le gabarit en deux blocs — périme
**tout** ce qui montre ce gabarit. La maturation a bien recensé les deux transcrits
et statué sur la **ligne** `Procéder ?` qu'ils portent (D5), mais n'a pas déroulé
l'effet de bord sur leur **structure** : un exemple qui reproduit un gabarit est
invalidé par un changement de gabarit, pas seulement par la suppression d'une de ses
lignes.
