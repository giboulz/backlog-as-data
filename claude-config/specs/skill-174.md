---
id: SKILL-174
title: mature : séparer le quoi du pourquoi (récap, sonde, gate de fermeture)
type: ticket
status: shipped
priority: could
blockedBy: SKILL-172, SKILL-173
exec:
  model: sonnet
  effort: medium
  review: light
  matured: 2026-10-15
---

# SKILL-174

## Problème

Après SKILL-173, les plus gros blocs de `commands/mature.md` servent à chaque passe :
`## Récap avant effets de bord` (10,4 Ko), `### Sonde d'origine et de profondeur`
(7,6 Ko), `## Étape 4 — Gate de fermeture` hors sous-sections (5,0 Ko) — tailles
`awk` par titre, 2026-10-14. Comme pour `sdd-run-ticket` (SKILL-172), règle et
justification y sont entremêlées.

## Décision

Orientation discutée le 2026-10-14, tranchée à la maturation (§ Portée, D1 à D5) :

- même méthode que SKILL-172, dont ce ticket attend le retour d'expérience ;
- **le récap est une barrière de confirmation** et porte déjà deux candidats mémoire
  (« récap-barrière inobservable en un tour », « récap défaut oui traité comme
  bloquant ») : y toucher en dernier, et tout passage qui y est coupé doit montrer
  qu'il ne change pas le comportement de confirmation ;
- gain non chiffré tant que l'inventaire des passages « pourquoi » n'est pas fait.

Retour d'expérience de SKILL-172, constaté par `git log -1 --format=%b f7b9402`
dans `$HOME/.claude` : 2 replis D4 (M3, M11), gain 109406 → 106881 octets. La
méthode tient ; le gain est modeste. Ce ticket la reprend telle quelle et ne promet
aucun chiffre : il rapporte le gain mesuré.

## Portée

Tranché à la maturation (2026-10-15).

- **D1 — périmètre : les trois blocs du § Problème seulement** —
  `### Sonde d'origine et de profondeur`, `## Étape 4 — Gate de fermeture` hors de
  sa sous-section `### Régime (d) et ticket traitant…` (déjà un pointeur depuis
  SKILL-173), et `## Récap avant effets de bord`, **traité en dernier** dans
  l'ordre des gestes.
- **D2 — domicile de l'argumentaire : un fichier neuf `docs/mature.md`.** Même
  motif que SKILL-172 D2 : une spec livrée est un compte rendu daté
  (`commands/mature.md`, § Étape 5), on n'y appende pas. `docs/` est déjà dans le
  périmètre des gardes de contenu (`SCAN_DIRS` de
  `__tests__/commands-shape-coherence.test.js`, SKILL-170) et n'a aucun plafond de
  taille. `docs/sdd-run-ticket.md` n'est pas réutilisé : c'est la référence d'un
  autre skill.
- **D3 — l'inventaire ci-dessous fait foi**, avec le critère de SKILL-172 D3 : un
  passage est **déplacé** (Mn) quand il ne prescrit rien — ni ⛔, ni conduite, ni
  STOP — et que la règle qu'il justifie reste énoncée à l'impératif dans le skill ;
  **gardé** (Kn) quand un test le lit, ou quand il porte une conduite ou un interdit.
- **D4 — repli, repris de SKILL-172 D4.** Un test existant qui rougit sur un
  passage déplacé le fait rester. Aucune assertion existante n'est modifiée ni
  retirée. L'implémenteur remet le passage dans le skill, le retire de `docs/`,
  retire son ancre de la liste du test neuf, et le signale dans son rapport
  (« Mn gardé : rouge sur `<fichier>:<ligne>` »). Ce repli est prévu ici, ce n'est
  donc pas une escalade.
- **D5 — la confirmation du récap est hors d'atteinte.** Aucun passage déplacé du
  § Récap n'appartient au bloc du bandeau, au bloc de gate, à la liste fermée des
  signaux, à la règle `oui` / toute autre réponse, à « Ce qu'« oui » autorise » et
  sa puce `(i)`, au « Le chemin nominal n'a aucune question », au « Le dosage ne
  désarme pas la gate », ni au « Coût assumé ». Les six locutions de
  `tools/sdd/points-d-arret.json` du § Récap (`: n'attendant`, `rendes la main.`,
  `tu t'arrêtes`, `⛔ STOP`, `Procéder ?`, `→ arrêter.**`) sont toutes dans des
  passages gardés. Constat, depuis `$HOME/.claude` :
  `node -e "for (const e of require('./tools/sdd/points-d-arret.json').points) if (e.fichier==='commands/mature.md' && /Récap|Étape 4|Sonde/.test(e.section)) console.log(e.section.slice(0,30),'|',e.locution)"`.
  Les passages déplacés du récap sont de l'historique (M11), une justification
  d'ordre d'écriture (M9, M10, M12), ou un motif de risque (M13 à M16) : aucun ne
  dit quand répondre, quand s'arrêter, ni quoi demander.

Constat des épinglages à la maturation : chaque ancre a été cherchée par
`grep -nF -- "<ancre>" __tests__/*.js`, et chaque assertion trouvée relue. Les
passages que lit une assertion positive sont gardés : dans la sonde, les trois
motifs de l'instrument (`/PowerShell/`, `/CRLF/`, `/code de sortie/i`),
`/jamais déduit du nom de fichier/i`, `/au plus \*{0,2}deux\*{0,2} fois/i`,
`/2 des 73/`, `/c['’]est le \*{0,2}porteur\*{0,2} qui vit hors du dépôt de maturation/i`
(`__tests__/mature-skill-coherence.test.js`, MAT57 et MAT58) ; dans le récap,
`/illustration/i`, `/rendu avant les mutations dans le m[êe]me tour/i`,
`/n['’]est pas interrogatif/i` et le paragraphe `Coût assumé`
(`__tests__/recap-bandeau-gate-coherence.test.js`). Les ancres de l'inventaire
n'apparaissent dans les tests que dans des commentaires ou des messages d'échec.
Chaque ancre apparaît une fois dans le skill aplati (constat : un `node -e` qui
compte les occurrences sur `commands/mature.md` aux espaces fusionnés).

### Inventaire — § Sonde d'origine et de profondeur

| # | Passage (début → fin) | Sort | Texte gardé dans le skill |
|---|---|---|---|
| K1 | « ⛔ **L'instrument est `node -e`, jamais `grep`** » et ses trois puces | gardé | inchangé (MAT57 lit PowerShell, CRLF, code de sortie) |
| M1 | « — recopiée à travers un shell » → « accepte alors n'importe quoi. » | déplacé | la phrase devient : « Il s'écrit en **littéral de regex**, jamais en chaîne passée à `new RegExp`. » |
| M2 | « : une spec qui **cite** un marqueur » → « un faux porteur. » | déplacé | la phrase devient : « ⛔ Le motif est **ancré** sur la **ligne entière**, date comprise, jamais une sous-chaîne. » |
| K2 | « La sonde **retire d'abord** » → « **deux** issues », et ses deux puces | gardé | inchangé (MAT57 lit le cas mixte et les deux issues) |
| M3 | « Sans cela les deux gardes s'éteindraient en silence » → « pour fermer. » | déplacé | — |
| M4 | « Deux sauts suffisent à répondre » → « insensible aux cycles : » | déplacé | la phrase en gras « **La profondeur se constate en rejouant la même sonde, au plus deux fois.** » reste, suivie de la liste |
| M5 | « — sans eux, elle annoncerait `2+` » → « de 1 à `2+` » | déplacé | la phrase s'arrête à « qui les affiche. » |
| M6 | « : rien ne garantit que le nom » → « le CLI lui-même lit » | déplacé | la puce s'arrête à « **jamais déduit du nom de fichier**. » |
| K3 | puce « **Porteur cross-repo.** » entière | gardé | inchangée (MAT58 lit `2 des 73` et « c'est le porteur qui vit hors… ») |
| M7 | « , bien qu'il soit rédigé dans le même état de conviction qu'un traitant » | déplacé | la puce s'arrête à « reste « ordinaire » pour la sonde. » |

### Inventaire — § Étape 4 (hors sous-section)

| # | Passage (début → fin) | Sort | Texte gardé dans le skill |
|---|---|---|---|
| K4 | « Ce n'est **pas** un sixième régime » → « ce qui n'est pas le cas. » | gardé | inchangé : c'est un interdit (ne pas ajouter de `(f)`) |
| K5 | le paragraphe `--which` entier | gardé | inchangé : conduite |
| M8 | « : lui passer le porteur par réflexe » → « existe pour porter. » | déplacé | la phrase devient : « L'outil grave `--by` **verbatim** dans le marqueur `→ Traitée par …` sans rien valider. » |

### Inventaire — § Récap avant effets de bord (traité en dernier)

| # | Passage (début → fin) | Sort | Texte gardé dans le skill |
|---|---|---|---|
| M9 | « Elle est écrite en dernier » → « pour la remplir, mais elle » | déplacé | la phrase devient : « Elle s'affiche **avant la première mutation, quelle qu'elle soit**. » |
| M10 | « : un récap affiché après coup ne protège de rien » | déplacé | la phrase s'arrête à « avant la **réponse** à cette gate. » |
| K6 | « Le bandeau **n'est pas interrogatif** » → « tu t'arrêtes pour de bon. » | gardé | inchangé (assertions et trois locutions de points d'arrêt) |
| M11 | « C'est la contradiction que ce § portait jusqu'ici » → « un seul tour d'agent. » | déplacé | — |
| M12 | « : listée ici pour que « la première mutation » → « à commiter ci-dessous » (item 6) | déplacé | l'item s'arrête à « (`~/sdd-metrics`, jamais commitée). » |
| K7 | « ⚠️ Ce qui porte la clause est la **propriété** » → « quand la liste change » | gardé | inchangé jusque-là (assertion `/illustration/i`) |
| M13 | « — l'exemple, lui, a déjà dû être re-choisi trois fois » | déplacé | — (coupe dans la phrase de K7, qui finit alors à « quand la liste change. ») |
| M14 | « Les deux clauses seraient vraies séparément et fausses ensemble. » | déplacé | — |
| M15 | « — une question sans défaut rend l'indétermination coûteuse » → « ce qu'elle achète » | déplacé | la ligne devient : « **Ce qu'« oui » autorise, signal par signal** : » |
| K8 | « ⚠️ **Coût assumé.** » entier | gardé | inchangé : assertion, et sa dernière phrase est un garde-fou explicite |
| M16 | « Un dépôt ainsi ouvert et laissé sale » → « risque tout autant. » | déplacé | la puce s'arrête à « (la spec, `backlog.json`, `specs/backlog.md`). » |

Une coupe faite au milieu d'une phrase rend le **texte gardé** de la colonne de
droite. Pour toute autre coupe, la phrase qui précède reste verbatim. Aucune autre
reformulation dans le skill.

### Gestes, dans `claude-config` (`$HOME/.claude`), dans cet ordre

1. **`commands/mature.md`, sonde puis Étape 4** — appliquer M1 à M8.
2. **`commands/mature.md`, § Récap, en dernier** — appliquer M9 à M16, puis
   relancer `npx vitest run recap-bandeau-gate points-d-arret mature-skill` avant
   le geste suivant : un rouge y déclenche le repli D4.
3. **`commands/mature.md`, section neuve `## Référence hors du skill`** en fin de
   fichier, **en au plus 4 lignes non vides** (même forme que celle de
   `commands/sdd-run-ticket.md`) : elle nomme `$HOME/.claude/docs/mature.md`, dit
   qu'il porte les motifs des règles de la sonde, de l'Étape 4 et du récap, et
   qu'il n'est jamais nécessaire au déroulé d'une passe.
4. **`docs/mature.md`** (neuf) — un titre `# Référence de /mature — hors du skill`,
   un paragraphe d'en-tête qui dit ce qu'il porte et qu'il a été sorti par
   SKILL-174, puis `## Motifs des règles — sonde, Étape 4 et récap` avec trois
   sous-sections `### Sonde d'origine et de profondeur`, `### Étape 4 — Gate de
   fermeture`, `### Récap avant effets de bord`. Une puce par passage déplacé, dans
   l'ordre de l'inventaire ; chaque puce s'ouvre sur la règle justifiée, en gras et
   en quelques mots, puis donne le passage **verbatim**. Un paragraphe
   `Substitutions :` déclare les placeholders `<ALL_CAPS>` que citent les passages
   déplacés (M16 cite `<RACINE_CIBLE>`) : le garde F3 de
   `__tests__/commands-shape-coherence.test.js` fait foi, pas cette liste.

Ce que le geste ne touche pas, constaté :

- `tools/sdd/points-d-arret.json` — ses entrées des trois sections (constat : la
  commande de D5) sont toutes dans des passages gardés.
- Les fichiers `steps/mature-*.md` — aucun passage inventorié n'y renvoie.
- Les `PLAFOND_*` de `__tests__/skill-size-ceiling-coherence.test.js` — aucun ne
  plafonne `commands/mature.md` (constat : `grep -n "^const PLAFOND"` sur ce
  fichier rend `PLAFOND_SKILL`, qui vise `commands/sdd-run-ticket.md`,
  `PLAFOND_PROMPTS`, `PLAFOND_STEPS`, `PLAFOND_CLAUDE_MD`, `PLAFOND_RULES`).

## Hors-scope

- **Les autres sections de `commands/mature.md`** — Arguments, Étapes 1 (hors
  sonde), 2, 3, 5, 5.5, 6 et l'en-tête de Substitutions.
- **Les références historiques** (`SKILL-NN`, « constaté », « mesuré ») hors des
  passages inventoriés — non touchées.
- **Les specs livrées** — non retouchées (D2), aucun bandeau de supersession : le
  ticket déplace du texte, il ne remplace aucune décision.
- **Toute assertion existante** — aucune n'est modifiée (D4).
- **Un plafond de taille** pour `commands/mature.md` ou `docs/mature.md` — aucun.

## Tests

Tests d'abord, rouges avant le déplacement. On étend
`__tests__/reference-hors-skill-coherence.test.js` (même sujet : du texte sorti
d'un skill vers `docs/`) d'un `describe` neuf. Comparaisons sur le texte **aplati**
(espaces et sauts de ligne fusionnés). Chaque cas porte en commentaire sa
mutation-témoin :

1. `docs/mature.md` porte `## Motifs des règles — sonde, Étape 4 et récap`, puis
   `### Sonde d'origine et de profondeur`, `### Étape 4 — Gate de fermeture`,
   `### Récap avant effets de bord`, dans cet ordre — *mutation : retirer un
   titre → rouge*.
2. **Ancres déplacées** — pour chaque ancre, absente du skill aplati et présente
   dans `docs/mature.md` aplati : `doublement échappée` (M1), `faux porteur` (M2),
   `s'éteindraient en silence` (M3), `insensible aux cycles` (M4),
   `précisément pas le maillon` (M5), `le CLI lui-même lit` (M6),
   `état de conviction` (M7), `traité par lui-même` (M8), `écrite en dernier` (M9),
   `ne protège de rien` (M10), `un seul tour d'agent` (M11),
   `reste vrai même pour un effet de bord` (M12), `re-choisi trois fois` (M13),
   `vraies séparément et fausses ensemble` (M14), `indétermination coûteuse` (M15),
   `laissé sale` (M16). Une ancre retirée par le repli D4 sort de la liste.
   *Mutation : recopier une ancre dans le skill → rouge ; la retirer de `docs/`
   → rouge.*
3. **Règles gardées** — le skill aplati contient encore :
   ``Il s'écrit en **littéral de regex**, jamais en chaîne passée à `new RegExp`.``,
   `jamais une sous-chaîne`, `**jamais déduit du nom de fichier**`,
   `sans rien valider`, `Ce n'est **pas** un sixième régime`,
   `Elle s'affiche **avant la première mutation, quelle qu'elle soit**`,
   `**Ce qu'« oui » autorise, signal par signal**` —
   *mutation : en retirer une → rouge*.
4. `commands/mature.md` porte `## Référence hors du skill`, qui nomme
   `docs/mature.md`, en au plus 4 lignes non vides — *mutation : ajouter une
   cinquième ligne → rouge*.

Toutes les autres suites existantes restent vertes **sans retouche d'assertion** —
en particulier `mature-skill-coherence`, `recap-bandeau-gate-coherence`,
`points-d-arret-coherence`, `marqueur-fermeture-coherence` et
`commands-shape-coherence`. Une suite qui rougit déclenche le repli D4.

## Vérification

```bash
cd "$HOME/.claude" && node -e "console.log(require.resolve('vitest/package.json'))"
```

En worktree `claude-config`, `npm install` d'abord si la commande échoue
(`CLAUDE.md` global, § Environnement de test). Puis :

```bash
cd "$HOME/.claude" && npm test
```

Vert intégral. Puis :

```bash
cd "$HOME/.claude" && wc -c commands/mature.md docs/mature.md
cd "$HOME/.claude" && git diff main --stat -- __tests__/
```

Le rapport donne le gain **mesuré** (octets retirés de `commands/mature.md`,
avant/après `wc -c`), la liste des passages déplacés, et chaque repli D4 avec le
test qui l'a causé. Le `git diff --stat` sur `__tests__/` ne nomme que
`reference-hors-skill-coherence.test.js`.
