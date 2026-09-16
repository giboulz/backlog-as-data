---
id: SKILL-47
title: Promouvoir le wrapper extractBetween+null-check (etape6XX) vers helpers/prompt-blocks.js
type: ticket
status: shipped
priority: should
exec:
  model: sonnet
  effort: medium
  review: light
  matured: 2026-08-22
---

# SKILL-47

## Problème

Un wrapper identique — appel à `extractBetween(raw, from, to)`, suivi de
`expect(section, "<FICHIER> : section \"<A>\" → \"<B>\" introuvable (l'une des
deux ancres manque, ou elles sont dans le mauvais ordre).").not.toBeNull()`,
puis `return section` — existe désormais **verbatim** dans cinq fichiers de
test, sous cinq noms différents :

- `aggregator-wiring-coherence.test.js` (`etape645`)
- `impl-templates-coherence.test.js` (`etape65`)
- `reviewer-spawn-shape-coherence.test.js` et `sdd-reviewer-wiring-coherence.test.js`
  (`extractEtape63`)
- `escalation-wiring-coherence.test.js` (`etape665`, ajouté par SKILL-31)

Trouvé en revue de SKILL-31 (finding 7) : le seuil de promotion documenté par
`helpers/prompt-blocks.js` (« le jour où un troisième fichier en aura besoin »,
`specs/skill-34.md` § Décision D, déjà appliqué à `extractBetween` lui-même et
à `extractSection`) est franchi depuis au moins deux copies **avant**
SKILL-31 — celui-ci n'a fait qu'ajouter la cinquième occurrence du même motif.
La convention de traduction du `null` en rouge explicite (message d'échec,
ancres nommées) est exactement le genre de contrat que ce module documente
comme devant rester d'accord entre appelants — cinq copies indépendantes
peuvent diverger silencieusement au prochain ajustement du contrat
d'`extractBetween` (c'est déjà arrivé une fois : SKILL-42 finding 1, `end <=
start` ajouté pour ne jamais rendre `''`).

## Décision

Promouvoir un helper unique dans `__tests__/helpers/prompt-blocks.js`, du
type `sectionEntre(raw, from, to, fichier)` (nom indicatif), qui : appelle
`extractBetween`, traduit un résultat `null` en échec explicite nommant le
fichier et les deux ancres, et renvoie la section sinon. Il ne porte
**aucune** liste de contrôle (ancres, sections attendues) — celles-ci restent
déclarées par chaque appelant, en dur, comme le prescrit D3 pour ce module.

Remplacer les cinq wrappers locaux (`etape645`, `etape65`, `extractEtape63`
×2, `etape665`) par des appels à ce helper commun, sans changer le
comportement observable d'aucun test existant.

⚠️ **Amende `specs/skill-42.md`** (§ « Ce n'est PAS un déplacement… ») : ce
ticket fait rentrer un `expect` (et l'import `vitest` qu'il exige) dans
`prompt-blocks.js`, exactement ce que SKILL-42 y interdisait — parce que les
cinq appelants partagent désormais le MÊME message d'échec, ce qui n'était pas
le cas au seuil de SKILL-42 (trois appelants, promotion de la découpe
seulement). Trouvé en revue de SKILL-47 : cette réouverture doit être tracée
dans `specs/skill-42.md` lui-même (§ Amendement), pas seulement ici, sans quoi
un futur lecteur de SKILL-42 croit l'import `vitest` accidentel.

## Portée

| Fichier | Ticket propriétaire | Geste |
|---|---|---|
| `__tests__/helpers/prompt-blocks.js` | **SKILL-25 · SKILL-34/42/43** | ajout du helper `sectionEntre` (nom à trancher à l'implémentation) |
| `__tests__/aggregator-wiring-coherence.test.js` | **SKILL-26** | `etape645` → appel au helper commun |
| `__tests__/impl-templates-coherence.test.js` | **SKILL-25** | `etape65` → appel au helper commun |
| `__tests__/reviewer-spawn-shape-coherence.test.js` | **SKILL-34** | `extractEtape63` → appel au helper commun |
| `__tests__/sdd-reviewer-wiring-coherence.test.js` | **SKILL-23** | `extractEtape63` → appel au helper commun |
| `__tests__/escalation-wiring-coherence.test.js` | **SKILL-31** | `etape665` → appel au helper commun |

### ✅ Autorisations écrites

Données ici pour **SKILL-25 · SKILL-26 · SKILL-23 · SKILL-31 · SKILL-34/42/43**,
**bornées** au geste du tableau : la suppression du wrapper local et son remplacement par
un appel au helper commun. ⛔ Reste interdit dans ces cinq fichiers : le corps des `it`,
les ancres et les listes de contrôle déclarées en dur (D3 — elles restent chez chaque
appelant), et toute assertion nouvelle ou retirée.

⚠️ **Le compte de tests ne bouge pas** — ni en plus, ni en moins. C'est le signal
mécanique de ce ticket : un refactor de test qui change le compte a débordé.

⚠️ **D7 — surfaces intouchables** : la sortie JSON de `preflight.mjs`, le contrat d'appel
de `/send`, les hooks backlog, les agent-defs et leur générateur. Aucune ne bouge.

⚠️ **Plafonds** : ni `commands/sdd-run-ticket.md` ni `prompts/` ne sont touchés —
`PLAFOND_SKILL` et `PLAFOND_PROMPTS` sont **inchangés**. Si l'un bouge, la portée a
débordé : arrêter et signaler.

**Commit scopé, obligatoire** — `--only` sur les chemins nommés. `$HOME/.claude` est un
checkout vivant ; ni `stash` ni `clean`.

## Hors-scope

- Changer le comportement d'`extractBetween` lui-même : ce ticket ne touche
  que la couche d'appel (traduction du `null` en échec explicite).
- Toute section/ancre nouvelle : ce ticket ne fait que déplacer du code déjà
  vert, il n'ajoute aucune assertion.

## Tests

La suite existante (tous les fichiers de la § Portée) doit rester verte à
l'identique après le remplacement — aucune assertion nouvelle n'est requise
par ce ticket : c'est un refactor de test, pas un nouveau comportement à
couvrir.

- **La suite entière reste verte, au même compte** avant et après. Relever le compte
  **avant** de toucher quoi que ce soit, et le comparer après : c'est le seul signal
  mécanique de ce ticket.
- **Le helper traduit toujours le `null` en rouge explicite** — mutation-témoin, à
  appliquer **réellement** sur **un** des cinq appelants : casser une de ses deux ancres
  (la rendre introuvable) → **rouge**, avec un message nommant le fichier et les deux
  ancres. Puis révoquer par l'édition inverse. ⛔ Jamais par `git checkout -- <fichier>`.
  C'est la seule preuve que la promotion n'a pas perdu le contrat en route.
- ⛔ **Pas de fichier de test dédié au helper** : `prompt-blocks.js` n'en a pas, ses
  exports sont couverts par leurs appelants. En créer un dépasserait l'objet du ticket.

```bash
npm test
```

⚠️ `claude-config` monte ses worktrees **hors** de sa propre arborescence et gitignore
`node_modules/` : `npm install` y est un préalable **explicite**.

## Vérification

1. **`npm test` entièrement vert, au même compte qu'avant** — constaté, pas supposé.
2. **Les cinq sites d'appel** utilisent le helper commun : plus aucune définition locale
   du wrapper dans les cinq fichiers listés.
   ```bash
   grep -n "function etape645\|function etape65\|function extractEtape63\|function etape665" __tests__/*.test.js
   ```
   ne doit plus rien rendre.
3. **La mutation-témoin** du § Tests est appliquée réellement, le rouge constaté, puis
   révoquée — sans `git checkout --`.
4. **`PLAFOND_SKILL` et `PLAFOND_PROMPTS` inchangés** (aucun des deux fichiers n'est dans
   la portée).
5. **Le commit est scopé** aux six chemins du § Portée — `--only`, checkout vivant : ni
   `stash` ni `clean`.
