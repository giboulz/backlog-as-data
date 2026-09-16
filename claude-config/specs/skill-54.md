---
id: SKILL-54
title: Comprimer commands/sdd-run-ticket.md : le poste fixe le plus lourd du contexte orchestrateur
type: ticket
status: shipped
priority: should
exec:
  model: opus
  effort: high
  review: deep
  matured: 2026-08-24
---

# SKILL-54

## Problème

**Intention : réduire la consommation de tokens du cycle SDD.** Ce ticket rassemble ce
qu'on sait au 2026-08-22 ; sa Décision reste à écrire.

### Le poste : le skill est relu à chaque tour de l'orchestrateur

`commands/sdd-run-ticket.md` pèse **82 585 octets** (~21 k tokens). Contrairement à
`prompts/*.md` — lus **une fois** par le sous-agent qui en a besoin — le skill est dans le
contexte de l'orchestrateur et **relu à chaque tour**. C'est le poste fixe le plus lourd
du cycle.

### Trajectoire de sa taille

```
92 109  avant l'épic prompt-hors-skill (1708 lignes)
71 924  après SKILL-25 — les trois templates sortent vers prompts/
68 521  après SKILL-27 — compression des volets A et B. Point bas.
82 585  aujourd'hui
```

**−10,3 % par rapport au départ, mais +20,5 % depuis le point bas.** SKILL-26, 28, 31 et
49 ont chacun ajouté leur prose, chacun légitimement, chacun en re-mesurant le plafond.

⚠️ **Le plafond `PLAFOND_SKILL` fige, il ne réduit pas.** C'est sa nature : D9 dit
« le plafond est un constat, pas un objectif », et chaque ticket qui écrit dans le skill
le re-mesure vers le haut (D8). Rien dans le dispositif ne pousse jamais à la baisse.

### Où va réellement le coût, mesuré

Sur les 20 cycles enregistrés dans `~/sdd-metrics`, le terme dominant est le
**`cache_read`**, très loin devant l'output. Session `97cfdd24` du 2026-08-22, 5 cycles
`deep` : **63,5 M de `cache_read` pour 242 k d'output — 262×**. Le baseline de l'épic
donnait 193×.

Et le coût par cycle **croît avec son rang dans la session** :

| rang | ticket | `cache_read` du cycle |
|---|---|---|
| 0 | SKILL-26 | 10,6 M |
| 1 | SKILL-28 | 14,7 M |
| 2 | SKILL-31 | **17,6 M** — +66 % sur le premier |
| 3 | SKILL-48 | 15,4 M |

C'est mécanique : chaque tour relit le contexte accumulé. **Un skill plus léger réduit ce
coût à chaque tour, de chaque cycle, de chaque session** — c'est le seul levier qui agit
partout à la fois.

⚠️ **Limites de ces chiffres, à ne pas taire** : `tokens.scope` vaut `session-to-date`,
ce sont des **deltas** calculés à la main ; le 5ᵉ cycle est faussé par un lancement
parallèle ; un cycle d'une autre session porte un delta négatif (transcript probablement
compacté). Les ordres de grandeur tiennent, pas la précision fine.

### Le contrepoids honnête

`skill + prompts/` = **126 699 octets** contre 92 109 au départ, soit **+37 % de contenu
total**. L'épic a ajouté des consignes réelles (agrégateur, doctrine de session,
escalades). Ce qui a été corrigé, c'est le **placement** — 82 585 chez l'orchestrateur,
44 114 chez les sous-agents — pas le volume.

### ⚠️ Ce ticket rouvre délibérément une décision déjà prise

L'épic `prompt-hors-skill` a **explicitement écarté** toute cible de réduction :

- **D9** : « Taille du skill : **pas de cible inventée** — un plafond de non-régression
  **mesuré** » ;
- **C8** a retiré l'objectif « < 400 lignes » : *« Le chiffre est retiré, remplacé par un
  plafond de non-régression mesuré. »*

Ce qui justifie de rouvrir, c'est qu'**une donnée neuve existe** : quand C8 a tranché,
`~/sdd-metrics` était vide. On a maintenant 20 cycles et on sait où va le coût. La
réduction n'est plus un chiffre inventé, elle a une cible mesurable.

⛔ **Ne pas reproduire l'erreur de C8** : ne pas poser un objectif chiffré arbitraire
(« −30 % », « < 1200 lignes »). Ce qui doit être décidé à la maturation, c'est **ce qu'on
retire**, pas de combien.

### Pistes non instruites

Les deux précédents du dépôt, à examiner avant d'en inventer d'autres : SKILL-25 a
**déplacé** (les templates vers `prompts/`, lus par les sous-agents), SKILL-27 a
**compressé** (retiré la prose dont le piège était mort dans le code). ⛔ Le déplacement
vers `prompts/` est verrouillé par S3 — « comprimer le skill en déplaçant sa prose ici
n'est pas comprimer, c'est déménager » — et cette interdiction ne se rouvre pas
implicitement.

Reste à instruire : les sections que l'orchestrateur ne lit **jamais** dans un cycle
donné (les blocs `same-repo` quand il est en `cross-repo`, et l'inverse), et la prose
dont le piège est désormais gardé par un test.

> ⚠️ **Re-maturé le 2026-08-24** — une première tentative d'implémentation s'est
> arrêtée sans écrire une ligne : D3 était en contradiction avec lui-même et avec
> deux tickets propriétaires. Les § Décision, Portée, Hors-scope, Tests et
> Vérification ci-dessous sont ceux de la **seconde** maturation. Ce qui a été
> re-tranché est consigné en **D5** ; les mesures de la première maturation
> restent en place comme historique, avec leurs corrections datées.

## Instruction des deux pistes — mesurée le 2026-08-23

⚠️ **Le point de départ du § Problème est périmé.** Re-mesuré : **86 319 octets** (LF),
contre 82 585 à la rédaction — **+4,5 %** pendant l'attente. Et `PLAFOND_SKILL` vaut
`86319` : **le fichier est exactement sur son plafond, marge nulle.** Le cliquet décrit
au § Problème n'est pas une tendance, il est armé.

⚠️ **Corrigé le 2026-08-24 — ce relevé aussi est périmé.** `PLAFOND_SKILL` vaut
désormais **87 135** (re-mesuré par SKILL-56), et le fichier pèse **exactement
87 135 octets LF** : la marge est de nouveau nulle, 816 octets plus haut. Le
cliquet a re-cliqué **pendant l'attente de ce ticket** — deux fois, donc, depuis
sa rédaction. ⛔ Ne pas re-figer un troisième chiffre en dur : le § Vérification
énonce désormais un critère **relatif** (D5).

⛔ **Ne pas mesurer ce fichier au `wc -c` du working tree** : il est `i/lf w/crlf`, donc
le brut pèse un octet de plus par ligne (87 919 aujourd'hui). La seule mesure qui fait
foi est celle de `__tests__/skill-size-ceiling-coherence.test.js`, normalisée LF.

### Piste 1 — les sections conditionnelles : chiffrées

| Bloc | LF | Jamais lu quand |
|---|---|---|
| Étape 1.1 · 4.5 · 5.7 · `APPEL:impl-cross` · Variante cross-repo | 6 074 | mode = même repo |
| `APPEL:impl-same` | 1 197 | mode = cross-repo |
| Étape 6.4.5 + `APPEL:reviewer-deep` | 5 759 | review ≠ deep |
| `APPEL:reviewer-light` | 1 220 | review ≠ light |

Un cycle **même-repo + deep** traîne 7 294 octets (8,4 %) qu'il ne lira jamais ; un
cycle **même-repo + light**, 11 833 (13,7 %).

⚠️ **Correction du 2026-08-24 — l'Étape 1.1 est mal classée dans cette ligne.** Elle
décrit **deux issues**, et la seconde — « ticket trouvé nulle part → l'outil sort en
non-zéro, relaie le message et stoppe » — vaut **dans les deux modes**. Pire : c'est en
lisant cette section que l'orchestrateur apprend que le mode ne découle **pas**
mécaniquement de l'emplacement du ticket. Une section qu'il faut lire pour savoir dans
quel mode on est n'est pas une section « jamais lue en même-repo ». Le classement était
une erreur de la Piste 1, pas seulement un conflit de test — d'où sa sortie de D3 (D5).

### Piste 2 — elle est à l'envers, et ne porte pas de travail

Le § Problème supposait qu'un piège gardé par un test rendrait sa prose retirable.
**Dans ce dépôt, les tests exigent la prose au lieu de l'autoriser à partir.** Les
assertions sont libellées « la doctrine **est présente** », « **énonce** », « **justifie** »
(`__tests__/session-boundary-coherence.test.js`), « **décrit** le critère de mode actuel »
(`__tests__/mode-criterion-coherence.test.js`). Comptage sur toute la suite :

```
208  assertions qui EXIGENT de la prose   (toContain / toMatch)
 39  qui l'INTERDISENT                     (not.toContain / not.toMatch)
```

Rapport **5:1 en faveur du maintien**, et la plupart des 39 négatives portent sur des
`.js`, pas sur le skill. La suite de tests est un **second cliquet, dans le même sens
que le plafond**. Retirer un paragraphe gardé par l'une des 208 rend la suite rouge.

⛔ **La piste 2 est close par ce constat.** Ne pas la rouvrir en s'attaquant aux 208
assertions : ce serait décider qu'une classe d'entre elles sur-contraint, ce qui est un
autre ticket et un tout autre risque. Elle reste ici comme mesure, pas comme travail.

## Décision

**Chargement paresseux côté orchestrateur.** Les sections dont la lecture est
conditionnelle sortent du skill vers des fichiers que **l'orchestrateur lui-même** lit,
une fois, une fois la condition connue. À leur place, le skill garde **un pointeur
d'une ligne** portant la condition et le chemin.

### D1 — pourquoi ce n'est pas le déménagement interdit par S3

S3 interdit de comprimer le skill « en déplaçant sa prose vers `prompts/` ». La raison
tient au **lecteur** : `prompts/` est lu par les **sous-agents**, jamais par
l'orchestrateur — y envoyer une consigne d'orchestration, c'est la perdre.

Ici le lecteur ne change pas : c'est le même orchestrateur, au même moment du cycle. Ce
qui change est le **moment** de la lecture — à la demande au lieu d'à chaque tour. C'est
la propriété exacte que vise le § Problème (« relu à chaque tour », « le poste fixe le
plus lourd »).

⛔ **S3 n'est pas rouvert, et ne doit pas l'être** : rien de ce ticket ne va dans
`prompts/`, et `PLAFOND_PROMPTS` ne bouge pas.

### D2 — la destination est neuve et bornée

Un dossier `steps/`, distinct de `prompts/` par son lecteur. Il naît avec son propre
plafond de non-régression, `PLAFOND_STEPS`, mesuré au premier commit — ⛔ **sans quoi il
devient le déversoir que `prompts/` a failli être**, et la compression se retourne en
déménagement au commit suivant.

### D3 — ce qui part, et ce qui reste

> ⚠️ **Version du 2026-08-24.** La première rédaction de D3 faisait partir cinq
> sections et affirmait « les **quatre** blocs `APPEL:` restent dans le skill ». Les
> deux chiffres étaient faux et se contredisaient : le skill porte **cinq** blocs
> `APPEL:`, et le cinquième — `<!-- APPEL:aggregator -->` — vit **à l'intérieur** de
> l'Étape 6.4.5, que D3 faisait partir. Voir D5.

Partent, **corps seulement** : **Étape 4.5**, **Étape 5.7**, **Variante cross-repo**
(cross-repo) et **Étape 6.4.5** (dosage `deep`).

Mesuré à la re-maturation, en octets LF, sur un fichier de **87 135** :

| Section | LF | Sort ? |
|---|---|---|
| Étape 4.5 | 1 201 | ✅ |
| Étape 5.7 | 1 562 | ✅ |
| Variante cross-repo | 1 135 | ✅ |
| Étape 6.4.5 | 4 413 | ✅ **moins** le bloc d'appel ci-dessous |
| dont `<!-- APPEL:aggregator -->` | 1 260 | ❌ **reste dans le skill** |
| **Étape 1.1** | 1 000 | ❌ **retirée de D3** (D5) |
| **Corps réellement retiré** | **7 051** | **8,1 % du fichier** |

⛔ **Les cinq blocs `APPEL:` restent dans le skill** — les quatre que la première
rédaction avait comptés, **et `APPEL:aggregator`**. Le corps de l'Étape 6.4.5 part,
son bloc d'appel reste sur place, sous le pointeur.

`__tests__/impl-templates-coherence.test.js` les y épingle : sa famille 10 est un
contrôle croisé mode d'emploi ↔ prompt d'appel, sa famille 6 une anti-re-duplication
qui se lit contre le skill, et un `describe` distinct (« contrôle croisé : bloc
APPEL:aggregator ↔ prompts/aggregator.md ») fait de même pour le cinquième.

⚠️ **Ces assertions-là ne coûtent rien**, et c'est ce qui rend la décision gratuite :
elles lisent le fichier **entier**
(`extractBlockAfterMarker(readFile(SDD_FILE), AGGREGATOR_MARKER)`), pas une section.
L'endroit du marqueur dans le skill leur est indifférent — déplacer la prose autour
de lui ne les fait pas bouger. Vérifié à la re-maturation.

⚠️ **Le pointeur de l'Étape 6.4.5 est donc le seul des quatre à cohabiter avec un
bloc d'appel.** Il doit le dire explicitement — « le corps de l'étape est dans
`steps/review-deep.md` ; le bloc d'appel ci-dessous reste ici » — sinon la lecture
fait un aller-retour que rien n'annonce. ⛔ Ne pas « ranger » ce bloc ailleurs dans
le skill pour éviter la cohabitation : ce serait une réorganisation, hors de ce
ticket.

### D4 — pas de cible chiffrée

Le gain est **constaté**, pas promis : ce qui est décidé est **ce qui part** (D3), le
chiffre n'en est que la conséquence. ⛔ Ne pas transformer les 10,6 % en objectif, ni
ouvrir un successeur qui viserait un pourcentage — c'est l'erreur de C8 que le
§ Problème interdit de reproduire.

⚠️ **Le plafond ne descend pas de lui-même.** `PLAFOND_SKILL` est un plafond de
non-régression : après retrait, il est **re-mesuré à la baisse par ce ticket**, ce qui
est le seul cas où le baisser est légitime — le contenu a réellement quitté le fichier.
⛔ Hors de ce cas, jamais le baisser.

### D5 — ce que la re-maturation du 2026-08-24 a re-tranché

La première tentative d'implémentation s'est arrêtée **avant toute écriture**, comme
la spec le lui ordonnait. Elle avait raison : trois blocages réels, tous vérifiés
depuis. Voici ce qui est décidé pour chacun.

**D5.a — `aggregator-wiring-coherence.test.js` : autorisation donnée, bornée à la cible de
lecture.** Ce fichier (propriété **SKILL-26**) n'était nommé **nulle part** dans la
première rédaction. Il découpe le skill entre `## Étape 6.4.5` et `## Étape 6.5` par
un helper dédié (`etape645`, ligne 38) et y vérifie **sept** invariants de fond : les
deux contrôles de perte, le fait que `light` saute l'étape, que le spawn ne compte pas
dans `<n_relecteurs>`, qu'un dépôt manquant impose un respawn. Déplacer le corps de
6.4.5 les fait toutes rougir.

Décision : **SKILL-54 est autorisé à repointer la cible de lecture de ce helper** vers
`steps/review-deep.md`. ⛔ **Les assertions elles-mêmes ne sont pas touchées** — ni
leur libellé, ni leur motif, ni leur nombre.

⚠️ **Ce n'est pas la piste 2, et la distinction est le cœur de cet arbitrage.** La
piste 2 close proposait de **relâcher** des assertions positives — décider qu'une
classe d'entre elles sur-contraint. Ici on ne relâche rien : l'invariant reste aussi
strict, sur le même texte, à sa nouvelle adresse. Les sept assertions ne portent pas
sur *le fichier skill*, elles portent sur *l'étape* ; si l'étape déménage et que le
test la suit, la garantie achetée par SKILL-26 est conservée **à l'identique**.

⛔ **Ne pas résoudre ce point en faisant lire au test l'union du skill et de
`steps/`.** Chercher dans deux fichiers rouvre le faux-négatif « la présence ailleurs
masque la disparition », que la famille I1 de `commands-shape-coherence` documente et
que la gate de SKILL-58 vient de sanctionner (2026-08-24, finding 4). Une assertion
lit **un** fichier, celui qui porte le comportement.

**D5.b — l'Étape 1.1 sort de D3.** `__tests__/mode-criterion-coherence.test.js`
(propriété **SKILL-49**) exige que `## Étape 1.1` existe dans le skill **et** que son
contenu matche `/git dir/i` (lignes 61-74). Un pointeur d'une ligne ne satisfait ni
l'un ni l'autre.

Mais le motif du retrait n'est pas le test : c'est que **le classement de l'Étape 1.1
en section conditionnelle était faux** (cf. la correction du 2026-08-24 en Piste 1).
Elle reste donc dans le skill, telle quelle, et **aucune autorisation n'est demandée
sur `mode-criterion-coherence.test.js`** — qui redevient, pour de bon cette fois, un
test que ce ticket ne fait pas bouger.

⛔ **Ne pas rédiger un pointeur qui glisserait « git dir » dedans pour verdir
l'assertion.** Ce serait faire passer un test sur une coïncidence lexicale alors que
son intention aurait migré ailleurs — une preuve fabriquée. La première tentative a
refusé ce geste ; ce refus est confirmé.

**D5.c — le critère de taille devient relatif.** Le § Vérification exigeait
« `PLAFOND_SKILL` re-mesuré strictement inférieur à **86 319** ». Ce nombre est faux
depuis SKILL-56, et le § Problème établit lui-même que ce plafond re-clique à chaque
ticket qui écrit dans le skill : y inscrire une constante, c'est garantir qu'elle sera
périmée à la prochaine attente — ce qui s'est produit **deux fois** sur ce seul ticket.
Le critère devient : *strictement inférieur à la valeur de `PLAFOND_SKILL` constatée
au moment de l'implémentation*. ⛔ Ce n'est pas une cible chiffrée au sens de D4 : c'est
une assertion de non-régression, dans l'autre sens.

**Ce que la re-maturation n'a PAS fait.** Elle n'a touché ni D1, ni D2, ni D4, ni le
verrou S3, ni `PLAFOND_PROMPTS`. Le geste reste celui de la Décision : sortir du corps
du skill des sections dont la lecture est conditionnelle, vers un dossier `steps/` lu
par le même orchestrateur, à la demande.

## Portée

| Fichier | Ticket propriétaire | Geste |
|---|---|---|
| `commands/sdd-run-ticket.md` | — | retrait des **4** corps de section de D3, remplacés chacun par un pointeur d'une ligne — `APPEL:aggregator` **reste** sous le pointeur de 6.4.5 |
| `steps/cross-repo.md` | — | **neuf** : Étapes 4.5, 5.7 et la Variante cross-repo. ⛔ **Pas l'Étape 1.1** (D5.b) |
| `steps/review-deep.md` | — | **neuf** : Étape 6.4.5 (agrégation), **corps seul**, sans son bloc d'appel |
| `__tests__/skill-size-ceiling-coherence.test.js` | **SKILL-27** | `PLAFOND_SKILL` re-mesuré **à la baisse** (daté, attribué à SKILL-54) + `PLAFOND_STEPS` neuf |
| `__tests__/commands-shape-coherence.test.js` | **SKILL-27** | assertions de forme sur les pointeurs |
| `__tests__/aggregator-wiring-coherence.test.js` | **SKILL-26** | **repointer la cible de lecture** du helper `etape645` vers `steps/review-deep.md`. ⛔ Assertions inchangées (D5.a) |
| `.gitattributes` | — | `steps/*.md text eol=lf`, comme le verrou posé par SKILL-25 sur `prompts/` |

### ✅ Autorisations écrites

Données ici pour **SKILL-27** (`skill-size-ceiling-coherence.test.js` et
`commands-shape-coherence.test.js`) et pour **SKILL-26**
(`aggregator-wiring-coherence.test.js`), bornées aux gestes du tableau.

⚠️ **L'autorisation SKILL-26 est la plus étroite des trois, et sa borne est
littérale** : *où* le helper lit, jamais *ce que* les assertions vérifient. Si le geste
demande de modifier un motif, un libellé ou le nombre d'assertions : **arrêter et
signaler** — on serait sorti de D5.a et entré dans la piste 2.

⚠️ **Chaque pointeur doit dire quoi faire s'il ne peut pas lire le fichier** — même
exigence que la famille 8 de `impl-templates-coherence` sur les prompts d'appel. Un
pointeur muet en cas d'échec transforme une lecture ratée en étape silencieusement
sautée : ⛔ c'est le seul mode de défaillance neuf qu'introduit ce ticket, il doit être
couvert.

⚠️ **`PLAFOND_PROMPTS` ne bouge pas** : rien n'est écrit dans `prompts/`. ⛔ Ne pas le
re-mesurer « au cas où ».

⚠️ **D7 — surfaces intouchables** : la sortie JSON de `preflight.mjs`, le contrat
d'appel de `/send`, les hooks backlog, les agent-defs et leur générateur. Aucune ne
bouge.

**Commit scopé, obligatoire** — `--only` sur les chemins nommés. `$HOME/.claude` est un
checkout vivant ; ni `stash` ni `clean`.

## Hors-scope

- **Déplacer quoi que ce soit vers `prompts/`** — verrouillé par S3 (D1).
- **Déplacer les blocs `APPEL:`** — les **cinq**, `APPEL:aggregator` compris, sont
  épinglés dans le skill par `impl-templates-coherence` (D3).
- **Déplacer l'Étape 1.1**, et par conséquent **toucher à
  `__tests__/mode-criterion-coherence.test.js`** — retirées de D3 par D5.b.
- **Relâcher les 208 assertions positives** — c'est la piste 2, close par mesure.
  ⚠️ Repointer la cible de lecture d'un helper (D5.a) **n'en fait pas partie** : rien
  n'y est relâché.
- **Poser une cible de réduction chiffrée** (D4), ni ici ni dans un successeur.
- **Toucher au contenu des sections déplacées** : c'est un **déplacement**, pas une
  réécriture. ⛔ Si le geste demande de reformuler une consigne pour qu'elle tienne
  ailleurs : **arrêter et signaler**.
- **Analyser les mesures de `~/sdd-metrics`** — hors-scope de l'épic, traité ailleurs.
  Les chiffres du § Problème restent des ordres de grandeur, avec leurs réserves.
- **La doctrine de frontière de session** et la « Note sur les agents parallèles » —
  non conditionnelles, lues à chaque cycle, hors de D3.

## Tests

`__tests__/skill-size-ceiling-coherence.test.js` (SKILL-27) :

- `PLAFOND_SKILL` re-mesuré **à la baisse**, commentaire daté et attribué à SKILL-54,
  disant que le contenu a quitté le fichier (le seul motif de baisse admis) ;
- `PLAFOND_STEPS` neuf : somme des octets LF de tous les `steps/*.md`, listés par
  lecture du dossier — même forme que `PLAFOND_PROMPTS` ;
- `PLAFOND_PROMPTS` **inchangé** (assertion de non-régression du verrou).

`__tests__/commands-shape-coherence.test.js` (SKILL-27) :

- chacun des **4** corps retirés a laissé un **pointeur** nommant sa condition et son
  chemin `steps/…` ;
- chaque pointeur dit **quoi faire si la lecture échoue** ;
- le skill ne porte **plus** le corps des sections déplacées (assertions **négatives**,
  sur une ancre de chacune) ;
- le skill porte **toujours** `## Étape 1.1` avec son critère (assertion **positive** de
  non-régression : c'est la section que D5.b a explicitement retirée du retrait, et
  rien ne doit la faire partir par inadvertance) ;
- le pointeur de l'Étape 6.4.5 **annonce la cohabitation** avec le bloc
  `APPEL:aggregator` resté sur place (D3) ;
- chaque `steps/*.md` cible existe et est **autonome** — il ne renvoie pas au skill pour
  se comprendre.

`__tests__/aggregator-wiring-coherence.test.js` (SKILL-26) :

- le helper `etape645` lit **`steps/review-deep.md`**, pas `commands/sdd-run-ticket.md` ;
- les **sept** assertions qu'il sert sont **inchangées** et **vertes** — leur nombre et
  leurs motifs sont eux-mêmes un invariant de ce ticket : si l'une d'elles doit être
  amendée pour passer, la borne de D5.a est franchie → **arrêter et signaler** ;
- les assertions du même fichier qui lisent le skill entier (l'Étape 6.5 ne prescrit
  plus la fusion, les blocs `APPEL:reviewer-*`) **restent pointées sur le skill**.

Tournures **robustes**, pas d'`includes` naïf (cf. SKILL-15/16) : escalader plutôt
qu'un test fragile.

## Vérification

- `npm test` vert — en particulier `impl-templates-coherence`, `session-boundary` et
  `skill-49-mode-criterion`, qui épinglent de la prose du skill : **aucune ne doit
  bouger**. Contrairement à la première rédaction, c'est maintenant **vrai et vérifié** :
  `impl-templates-coherence` lit le fichier entier pour les blocs `APPEL:` (D3), et
  l'Étape 1.1 qu'épingle `skill-49-mode-criterion` ne part plus (D5.b). Si l'une casse,
  le retrait a débordé de D3 → **arrêter et signaler** ;
- `aggregator-wiring` vert **avec ses sept assertions intactes**, lues dans
  `steps/review-deep.md` (D5.a) ;
- `PLAFOND_SKILL` re-mesuré est **strictement inférieur** à la valeur qu'il portait au
  moment de l'implémentation — relevée dans `skill-size-ceiling-coherence.test.js` avant le
  retrait, jamais recopiée de cette spec (D5.c). Ordre de grandeur attendu : ~7 000
  octets de moins, **constat et non objectif** (D4) ;
- relecture manuelle d'un cycle même-repo : les pointeurs cross-repo ne sont pas suivis,
  et rien ne manque à l'orchestrateur ;
- relecture manuelle d'un cycle `deep` : le pointeur de l'Étape 6.4.5 conduit bien au
  corps dans `steps/review-deep.md`, **et** le bloc `APPEL:aggregator` est trouvable
  sans quitter le skill.


---

## Escalades (D10)

> Ce chemin a été renommé par SKILL-65 : `aggregator-wiring.test.js` est cité ici
> délibérément, comme nom mort — compte rendu daté (politique SKILL-72), pas une
> prescription active.

Deux escalades E1 remontées par la gate de revue du cycle du 2026-08-25 (dosage
`deep`, 3 relecteurs, 15 remontées, 9 findings uniques). Les sept autres findings
ont été corrigés dans `f144afc` ; ces deux-ci demandent un arbitrage de l'auteur de
la spec, parce que les corriger sortirait du mandat que la spec elle-même pose.

### E1 — Finding 1 : les deixis du corps déplacé de l'Étape 6.4.5 ne pointent plus nulle part
→ Traitée par SKILL-68 (2026-08-25).

**Ce que la gate a trouvé** (remonté indépendamment par les trois relecteurs).
`steps/review-deep.md`:16 et :23 portent, verbatim depuis le skill, deux renvois
internes devenus pendants : « le bloc `<!-- APPEL:aggregator -->` **ci-dessous**,
recopié en entier » et « `<PROMPT_AGREGATEUR>` → **ce bloc**, recopié en entier ».
Le bloc `APPEL:aggregator`, lui, est resté dans `commands/sdd-run-ticket.md` (D3).
Un orchestrateur en dosage `deep` suit le pointeur, lit `steps/review-deep.md` en
entier, y trouve l'ordre de recopier « le bloc ci-dessous » — et n'a rien en dessous
que la liste des contrôles.

**Pourquoi l'implémenteur ne pouvait pas le corriger.** La spec exige simultanément
quatre choses qui, ensemble, sont insatisfiables : (a) le corps de 6.4.5 quitte le
skill ; (b) `APPEL:aggregator` reste dans le skill (D3, épinglé par
`impl-templates-coherence`) ; (c) aucune consigne déplacée n'est reformulée
(§ Hors-scope : « Si le geste demande de reformuler une consigne pour qu'elle tienne
ailleurs : **arrêter et signaler** ») ; (d) chaque `steps/*.md` est autonome
(§ Tests). (a)+(b)+(c) impliquent ¬(d). L'assertion d'autonomie écrite pour couvrir
ce risque (`commands-shape-coherence.test.js`:2588) ne teste que les motifs
`/sdd-run-ticket\.md/` et `/(dans|voir|cf\.?|revois|relis)\s+le skill/i` : elle reste
verte sur un « ci-dessous » orphelin, donc l'invariant (d) n'est pas gardé là où il
casse.

**Issues possibles, non tranchées.**
1. Lever (c) pour ces deux phrases seulement : remplacer « ci-dessous » / « ce bloc »
   par une désignation absolue (« le bloc `<!-- APPEL:aggregator -->` du skill »).
   Deux phrases, aucun autre effet — mais c'est la reformulation que le Hors-scope
   interdit, et elle affaiblit l'autonomie de `steps/` en la remplaçant par un renvoi
   nommé.
2. Lever (b) : emporter `APPEL:aggregator` dans `steps/review-deep.md`. Rend le
   fichier vraiment autonome, mais contredit D3 et fait rougir la famille 6 ainsi que
   le contrôle croisé d'`impl-templates-coherence`.
3. Durcir (d) plutôt que le contenu : étendre le motif d'autonomie aux deixis
   (`ci-dessous`, `ce bloc`, `ci-dessus`) et traiter le rouge qui en sort — ce qui
   ramène au choix entre 1 et 2, mais avec un garde-fou qui, lui, tiendra pour les
   prochains déplacements.

### E1 — Finding 6 : D5.a autorise à repointer la cible de lecture, sa borne interdit d'en corriger le libellé
→ Traitée par SKILL-68 (2026-08-25).

**Ce que la gate a trouvé** (remonté par deux relecteurs sur trois).
`__tests__/aggregator-wiring.test.js` — le helper `etape645()` lit désormais
`steps/review-deep.md`, mais ses sept messages d'échec (:85, :104, :120, :138, :153,
:171, :188) continuent d'interpoler `${SDD_FILE}`, soit
`commands/sdd-run-ticket.md`. Concrètement : si quelqu'un retire de
`steps/review-deep.md` la prescription « Respawne CE relecteur, avec le MÊME
`<CHEMIN_RAPPORT>` », le test rougit en envoyant l'opérateur ouvrir
`commands/sdd-run-ticket.md` § 6.4.5 — où il ne trouvera qu'un pointeur de sept
lignes qui n'a jamais porté cette phrase. La garantie tient ; son message de rupture
est faux.

**Pourquoi l'implémenteur ne pouvait pas le corriger.** D5.a l'autorise à repointer
la cible de lecture d'un helper, et pose dans la même phrase sa borne : « ⛔ les
assertions ne sont pas touchées — ni leur libellé, ni leur motif, ni leur nombre ».
Corriger les sept messages, c'est toucher leur libellé. Le § Portée prescrit
littéralement **arrêter et signaler** dans ce cas. À noter que le même commit a
traité l'autre helper repointé de façon opposée (`commands-shape-coherence.test.js`
:2176-2181 a bien mis à jour titre et message vers `steps/cross-repo.md`) : les deux
repointages ne peuvent pas rester régis par deux règles différentes.

**Issues possibles, non tranchées.**
1. Lever la borne pour ce cas précis : autoriser la mise à jour d'un libellé **quand
   elle ne fait que suivre la cible de lecture que D5.a vient d'autoriser à changer**.
   Le geste tient en un `${SDD_FILE}` → `${REVIEW_DEEP_FILE}` sur sept messages et
   sept titres. C'est l'issue que l'implémenteur dit pouvoir appliquer immédiatement.
2. Maintenir la borne telle quelle et vivre avec des messages d'échec trompeurs dans
   `aggregator-wiring` — au prix d'un diagnostic qui envoie le mainteneur au mauvais
   fichier, et de l'incohérence avec le traitement de l'autre helper.
3. Revenir sur le repointage lui-même (garder les deux helpers sur le skill) : mais
   la prose testée n'y est plus, les assertions deviendraient vides — l'inverse de ce
   que D5.a cherchait à préserver.
