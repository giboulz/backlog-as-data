---
id: SKILL-172
title: sdd-run-ticket : séparer le quoi du pourquoi dans les sections du tronc
type: ticket
status: shipped
priority: could
blockedBy: SKILL-171
exec:
  model: sonnet
  effort: medium
  review: light
  matured: 2026-10-15
---

# SKILL-172

## Problème

Après SKILL-170 et SKILL-171, le tronc de `commands/sdd-run-ticket.md` reste l'essentiel
du fichier, et ses plus grosses sections servent à chaque cycle : `## Étape 6.6 —
Registre de revue` (15,9 Ko), `## Étape 6 — Phase 1` (10,8 Ko), `## Règles strictes`
(9,9 Ko), `## Étape 6.3` (7,8 Ko), `## Étape 6.8 — Mesure` (7,5 Ko).

Ces sections entremêlent la **règle** et sa **justification**. Exemple constaté dans
6.6 : un paragraphe entier justifie que la colonne Sévérité suive Disposition, un
autre que le gabarit croise exprès sévérité et disposition. Le fichier porte au moins
24 lignes de références historiques (`grep -c "SKILL-[0-9]\|vécu\|constaté\|finding
[0-9]"`, 2026-10-14).

## Décision

Orientation discutée le 2026-10-14, tranchée à la maturation (§ Portée, D1 à D4) :

- garder dans le tronc la règle à l'impératif ; déplacer l'argumentaire dans la spec
  du ticket qui l'a posée, avec un lien ;
- **au jugement, section par section, pas mécaniquement** : ces justifications
  existent souvent pour empêcher un agent de « simplifier » une règle. Une coupe qui
  retire le garde-fou d'une règle est une régression, pas un gain ;
- commencer par 6.6, puis 6.8 ; mesurer `cacheRead` par cycle avant/après.

Gain non chiffré : il demande un inventaire préalable des passages « pourquoi »
(c'est le premier livrable attendu de la maturation). Potentiellement le plus gros
gain de la série, et le plus risqué.

## Portée

Tranché à la maturation (2026-10-15).

- **D1 — périmètre : les §§ `## Étape 6.6 — Registre de revue (rédigé par TOI)` et
  `## Étape 6.8 — Mesure (écrite, pas publiée)` seulement**, comme l'orientation le
  disait. Les autres grosses sections (Étape 6, 6.3, Règles strictes…) sont
  hors-scope : on mesure d'abord ce que rapporte cette passe.
- **D2 — domicile de l'argumentaire : `docs/sdd-run-ticket.md`, pas les specs.**
  L'orientation visait « la spec du ticket qui l'a posée » ; écarté : une spec livrée
  est un compte rendu daté (`commands/mature.md`, § Étape 5), on n'y appende pas, et
  attribuer chaque passage à son ticket d'origine demanderait une enquête par
  passage. `docs/sdd-run-ticket.md` (créé par SKILL-170) est déjà le texte de
  référence du skill, jamais chargé par un cycle.
- **D3 — l'inventaire ci-dessous fait foi** (premier livrable de la maturation).
  Chaque passage est classé **déplacé** (Mn) ou **gardé** (Kn). Un passage est
  déplacé quand il ne prescrit rien — ni ⛔, ni conduite, ni STOP — et que la règle
  qu'il justifie reste énoncée à l'impératif dans le skill. Il est gardé quand il
  sert de garde-fou contre une simplification et qu'un test le lit, ou quand il
  porte une conduite.
- **D4 — un test existant qui rougit sur un passage déplacé le fait rester.** Aucune
  assertion existante n'est modifiée ni retirée : l'assertion est la trace qu'un
  ticket antérieur a jugé ce texte porteur. L'implémenteur remet le passage dans le
  skill, le retire de `docs/`, retire son ancre de la liste du test neuf, et le
  signale dans son rapport (« Mn gardé : rouge sur `<fichier>:<ligne>` »). Ce repli
  est prévu ici, ce n'est donc pas une escalade.

Constat des épinglages à la maturation : chaque ancre ci-dessous a été cherchée par
`grep -n -- "<ancre>" __tests__/*.js`. Seule `croisé exprès` est lue par une
assertion positive (`__tests__/severite-finding-coherence.test.js`,
`/croisé exprès/`) ; les autres n'apparaissent que dans des commentaires ou des
messages d'échec. Les tests de 6.8 (`review-log-wiring-coherence.test.js`) lisent
les lignes ⛔ (« ⛔ … à la main », « ⛔ … commit … sdd-metrics ») : elles restent.

### Inventaire — § Étape 6.6

| # | Passage (début → fin) | Sort | Texte gardé dans le skill |
|---|---|---|---|
| M1 | « et cette position n'est pas une préférence de lecture » → « n'est plus le sien. » | déplacé | la phrase devient : « Elle vient **après « Disposition »**, dans l'ordre des champs communs de `--finding` (relecteur → disposition → sévérité). » |
| K1 | « ⚠️ **L'appariement des deux colonnes … croisé exprès » → « être `écarté`. » | gardé | inchangé (assertion `/croisé exprès/`) |
| M2 | « Un gabarit qui les alignerait » → « existent pour séparer. » | déplacé | — |
| M3 | « ⚠️ Les deux seules préconditions écrites de l'Étape 6.7 » → « que ce cas est retenu. » | déplacé | — |
| M4 | « Sans cette ligne, l'inversion de l'Étape 6.5 » → « ses propres artefacts le disent. » | déplacé | — |
| M5 | « Le défaut explicite est le garde-fou » → « à ne pas inventer. » | déplacé | — |
| K2 | puces `ancestry`, `unknown-object`, `rangeError` | gardé | inchangées : elles portent les STOP inventoriés par `tools/sdd/points-d-arret.json` |
| M6 | « c'est la disposition mensongère la plus facile à produire » → « laisse passer. » | déplacé | la phrase s'arrête à « un implémenteur qui réannonce le commit relu n'a rien corrigé. » |
| M7 | « : elle ne porte le bon commit que par coïncidence » → « sur un travail correct. » | déplacé | « ⛔ Ne le vérifie **pas sur la pointe**. » (assertion `/pas sur la pointe/`) |
| M8 | « Sans ce contrôle, le registre boucle » → « jamais une ligne **mensongère**. » | déplacé | — |
| M9 | « , pas un effet de bord — « ce geste est-il vraiment conventionnel ? » » → « une fois. » | déplacé | « Le déclenchement de l'Étape 6.6.5 qui s'ensuit est **voulu**. » |

### Inventaire — § Étape 6.8

| # | Passage (début → fin) | Sort | Texte gardé dans le skill |
|---|---|---|---|
| K3 | « ⚠️ **C'est TOI qui lances cette commande** » → « silencieusement. » | gardé | inchangé : conduite, et le motif tient en une ligne |
| M10 | « : ce serait la coercition que tout ce dispositif refuse » → « la seule chose vraie que tu saches. » | déplacé | « ⛔ Jamais `mineur` par défaut, ni aucune autre valeur choisie par toi. L'écrivain enregistre `severity: null`. » |
| M11 | le paragraphe « ⚠️ **Le `ref` d'un finding est relevé AVANT le rebase de `/send`.** » entier | déplacé | — (il décrit un contrôle de l'écrivain, l'orchestrateur n'a rien à y faire) |
| M12 | « sur les titres réellement produits par ce dispositif » → « ou un `$`. » | déplacé | la phrase devient : « Le titre court est du texte libre recopié d'un rapport de relecteur, et ces rapports citent le code entre backquotes. » Le reste du paragraphe (substitution du shell, exception de l'apostrophe) est gardé |
| M13 | « C'est la seule étape qui **persiste** ces valeurs » → « que plus personne ne relira. » | déplacé | — |
| M14 | « L'absence de mesure est une mesure ; l'absence de fichier n'en est pas une. » | déplacé | — |
| M15 | « : un enregistrement écrit de tête » → « combat. » | déplacé | la ligne ⛔ « Ne rédige jamais ce fichier à la main, ni ne le corrige après coup. » reste |
| M16 | « : 10 à 15 sessions tournent en parallèle » → « ferme. » | déplacé | la ligne ⛔ … `~/sdd-metrics` … reste, suivie de « Les enregistrements s'accumulent … » |
| M17 | « L'y omettre biaiserait » → « relus. » | déplacé | — |

Une coupe faite au milieu d'une phrase rend le **texte gardé** de la colonne de
droite. Pour toute autre coupe, la phrase qui précède reste verbatim. Aucune autre
reformulation dans le skill.

### Gestes, dans `claude-config` (`$HOME/.claude`)

1. **`commands/sdd-run-ticket.md`** — appliquer l'inventaire aux §§ 6.6 et 6.8.
   Rien d'autre dans le fichier ne change, à part la section
   `## Référence hors du skill` (geste 3).
2. **`docs/sdd-run-ticket.md`** — appendre en fin de fichier une section
   `## Motifs des règles — Étapes 6.6 et 6.8`, avec deux sous-sections
   `### Étape 6.6` et `### Étape 6.8`. Une puce par passage déplacé, dans l'ordre de
   l'inventaire. Chaque puce s'ouvre sur la règle justifiée, en gras et en quelques
   mots, puis donne le passage **verbatim**. Mettre à jour le paragraphe d'en-tête
   (« l'exemple de bout en bout, la note sur les agents parallèles et la Doctrine… »)
   pour qu'il nomme aussi ces motifs. Il porte aussi SKILL-172, à côté de SKILL-170.
   Mettre à jour le paragraphe `Substitutions :` si un passage déplacé cite un
   placeholder `<ALL_CAPS>` qu'il ne déclare pas encore : c'est le garde F3 de
   `__tests__/commands-shape-coherence.test.js` qui fait foi, pas une liste écrite
   ici.
3. **`## Référence hors du skill`** du skill — mentionner les motifs des règles des
   Étapes 6.6 et 6.8 parmi le contenu de `docs/sdd-run-ticket.md`, **toujours en au
   plus 4 lignes non vides** (cas 3 de
   `__tests__/reference-hors-skill-coherence.test.js`). Reformuler les lignes
   existantes, ne pas en ajouter. La condition de lecture (« jamais nécessaire au
   déroulé d'un cycle ») reste.
4. **`PLAFOND_SKILL`** (`__tests__/skill-size-ceiling-coherence.test.js`) — **abaissé**
   à la taille mesurée du skill après rédaction définitive (y compris les replis de
   D4), avec son entrée de commentaire datée, marge nulle : même convention que
   SKILL-170. Mesurer par `npx vitest run skill-size-ceiling`, jamais estimer par
   delta.

Ce que le geste ne touche pas, constaté :

- `tools/sdd/points-d-arret.json` — ses huit entrées du § 6.6 (`| aucun — arrêt`,
  `t'es arrêté`, `` `aucun — arrêt ``, `d'un arrêt,`, `**STOP**.`, `: **arrête-toi`,
  `→ STOP**`, `ce STOP`) sont toutes dans des passages gardés, et le § 6.8 n'en a
  aucune. Constat, depuis `$HOME/.claude` :
  `node -e "for (const e of require('./tools/sdd/points-d-arret.json').points) if (/6\.[68] /.test(e.section)) console.log(e.locution)"`,
  et en filet le vert de T5/T6 de `__tests__/points-d-arret-coherence.test.js`. Une entrée qui
  rougirait malgré tout relève du repli D4 : le passage reste.
- `tools/sdd/gate.mjs:206` — son commentaire « ne porte le bon commit que par
  coïncidence » est le sien propre, il ne situe aucun texte dans le skill. Il reste.

## Hors-scope

- **Les autres sections du tronc** — `## Étape 6 — Phase 1`, `## Étape 6.3`,
  `## Règles strictes`, et les autres. Un éventuel ticket de suite se décide sur la
  mesure de cette passe (§ Vérification), pas avant.
- **Les références historiques** (`SKILL-NN`, « constaté », « vécu ») hors des
  passages inventoriés — non touchées.
- **Les specs livrées** — non retouchées (D2), aucun bandeau de supersession : le
  ticket déplace du texte, il ne remplace aucune décision.
- **La mesure `cacheRead` par cycle avant/après** — elle demande des cycles lancés
  **après** livraison. Elle se lit plus tard dans `~/sdd-metrics` ; le ticket
  rapporte le gain en octets, mesuré.
- **Plafond de taille pour `docs/`** — aucun, même motif que SKILL-170 : aucun cycle
  ne charge ce fichier.
- **Toute assertion existante** — aucune n'est modifiée (D4), à part la constante
  `PLAFOND_SKILL` et son commentaire (geste 4).

## Tests

Tests d'abord, rouges avant le déplacement. On étend
`__tests__/reference-hors-skill-coherence.test.js` (même sujet : du texte sorti du
skill vers `docs/`). Comparaisons sur le texte **aplati** (espaces et sauts de
ligne fusionnés), parce que les ancres peuvent tenir sur deux lignes. Chaque cas
porte en commentaire sa mutation-témoin :

7. `docs/sdd-run-ticket.md` porte `## Motifs des règles — Étapes 6.6 et 6.8`,
   `### Étape 6.6` et `### Étape 6.8`, dans cet ordre, après
   `### Doctrine de frontière de session` — *mutation : retirer un titre → rouge*.
8. **Ancres déplacées** — pour chaque ancre de la liste, elle est absente du skill
   aplati et présente dans `docs/` aplati : `pas une préférence de lecture` (M1),
   `Un gabarit qui les alignerait` (M2), `Les deux seules préconditions écrites`
   (M3), `ne laisserait aucune trace` (M4), `Le défaut explicite est le garde-fou`
   (M5), `la disposition mensongère la plus facile` (M6),
   `ne porte le bon commit que par coïncidence` (M7),
   `jamais une ligne **mensongère**` (M8), `ce geste est-il vraiment conventionnel`
   (M9), `la coercition que tout ce dispositif refuse` (M10),
   `relevé AVANT le rebase` (M11), `près de la moitié` (M12),
   `faux pour toujours` (M13), `L'absence de mesure est une mesure` (M14),
   `le registre inventé` (M15), `10 à 15 sessions` (M16), `biaiserait` (M17).
   Avant le déplacement, chaque ancre apparaît **une fois** dans le skill aplati. On
   le constate à l'écriture du test, et une ancre qui n'est pas unique est allongée.
   Une ancre retirée par le repli D4 sort de la liste. *Mutation : recopier une
   ancre dans le skill → rouge ; la retirer de `docs/` → rouge.*
9. **Règles gardées** — le skill aplati, fenêtré sur son §, contient encore :
   `croisé exprès` et `pas sur la pointe` (6.6) ;
   `Le déclenchement de l'Étape 6.6.5 qui s'ensuit est **voulu**` (6.6) ;
   `severity: null`, `Guillemets SIMPLES` et `apostrophe typographique` (6.8) —
   *mutation : en retirer une → rouge*.
10. `## Référence hors du skill` mentionne `6.6` et `6.8` (en plus du cas 3, qui
    plafonne toujours à 4 lignes non vides) — *mutation : retirer la mention →
    rouge*.

Toutes les autres suites existantes restent vertes **sans retouche d'assertion**.
Une suite qui rougit déclenche le repli D4. Le `PLAFOND_SKILL` abaissé (geste 4)
fait passer `skill-size-ceiling-coherence` au vert à marge nulle.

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
cd "$HOME/.claude" && wc -c commands/sdd-run-ticket.md docs/sdd-run-ticket.md
cd "$HOME/.claude" && git diff main --stat -- __tests__/
```

Le rapport donne le gain **mesuré** (octets retirés du skill, avant/après `wc -c`),
la liste des passages déplacés, et chaque repli D4 avec le test qui l'a causé. Le
`git diff --stat` sur `__tests__/` ne nomme que
`reference-hors-skill-coherence.test.js` et `skill-size-ceiling-coherence.test.js`.
