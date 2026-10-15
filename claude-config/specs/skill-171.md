---
id: SKILL-171
title: sdd-run-ticket : branches conditionnelles en fichiers d'étape, liste steps émise par preflight
type: ticket
status: maturing
priority: should
blockedBy: SKILL-170
---

# SKILL-171

## Problème

Suite de SKILL-170 (même constat de coût : la relecture du contexte domine). Une
partie du texte de `commands/sdd-run-ticket.md` ne sert que sur des branches que la
plupart des cycles ne prennent pas. Fréquences sur les 305 cycles de
`~/sdd-metrics/cycles/**/*.json` (premier spawn, `spawnIndex` 0 ; constat du
2026-10-14) :

| Branche | Fréquence | Sections | Taille |
|---|---|---|---|
| `mode: cross-repo` | 64 / 305 (21 %) | 1.1, 4.5, 5.7, part cross de 1.2 | ~3,5 Ko + part de 1.2 |
| `dosage: deep` | 114 / 305 (37 %) | 6.4.5, passages `deep` de 6.3 et 6.6 | ~1,9 Ko + passages |
| escalade E1/E3 | 0 disposition « escal… » enregistrée | 6.6.5 | 2,9 Ko |

À **ne pas** sortir, les données le contredisent : 6.5 (correcteur) sert dans 86 % des
cycles (`u` > 0 : 262 / 305) ; le bloc revue 6.2–6.6.5 sert dans 99,7 % (`dosage:
none` : 1 / 305).

## Décision

À trancher à la maturation ; orientation discutée le 2026-10-14 :

- fichiers d'étape lus à la demande (`cross-repo.md`, `deep.md`, `escalade.md`),
  rangés **hors de `commands/`** — un sous-dossier de `commands/` risque d'être exposé
  en commandes slash (à vérifier) ; `prompts/sdd-run-ticket/` est le candidat ;
- **l'outil nomme les fichiers à lire, pas la prose** : `preflight` connaît déjà le
  mode et le dosage, il émet une liste `steps: [...]` dans son JSON. Garde-fou contre
  l'étape sautée (cf. candidat mémoire « étape sautée dans un skill exécuté à la
  main ») ; un test vérifie que chaque fichier d'étape est référencé par le tronc ;
- limite à garder écrite : un fichier lu par `Read` séjourne dans le contexte comme le
  texte d'un skill — on ne gagne que sur les branches **non prises**.

Gain attendu pondéré par les fréquences : ~7 Ko par ticket (avec SKILL-170 : ~16,6 Ko,
≈ 14 % du fichier). Estimation — à mesurer avant/après sur `cacheRead` par cycle.

SKILL-173 réutilise le mécanisme `steps` pour `/mature`.

## Portée

_(à remplir)_

## Hors-scope

_(à remplir)_

## Tests

_(à remplir)_

## Vérification

_(à remplir)_
