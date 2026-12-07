---
id: SKILL-258
title: gate de revue : vérifier que les constats « à rejouer au codage » de la spec ont été rejoués
type: ticket
status: maturing
priority: should
---

# SKILL-258

## Problème

Ouvert par `/reflect` le 2026-11-23. Quand une spec confie à l'implémenteur un
constat « à rejouer au codage » (porteurs à re-greper, mutations-témoins à
jouer), il arrive qu'il ne le rejoue pas, le déclare dans son rapport, et que
le cycle intègre quand même : ni la gate de revue ni l'orchestrateur ne
regardent cette ligne. Cinq occurrences, dont SKILL-215 et SKILL-219. Même
famille : le rouge exigé par § Tests jamais constaté avant le code (six
candidats), alors que `prompts/impl-same.md` le prescrit.

Candidats porteurs : `candidate-constat-a-rejouer-au-codage-saute` (n=5),
`candidate-impl-sdd-etape-rouge-non-constatee` (n=3),
`candidate-impl-sdd-saute-npm-test-ticket-e2e` (n=2),
`2026-11-06-impl-code-avant-tests`, `impl-tests-rouges-non-constates`,
`implementeur-sdd-code-avant-tests`, `candidate_impl_rouge_lib_non_constate`,
`candidate_impl_no_verify_pour_run_rouge`.

## Décision

_(à remplir)_

## Portée

_(à remplir)_

## Hors-scope

_(à remplir)_

## Tests

_(à remplir)_

## Vérification

_(à remplir)_
