// Plafonds de non-régression de TAILLE — SKILL-27 (specs/skill-27.md, volet C).
//
// SKILL-25 a sorti ~36 Ko de mode d'emploi de commands/sdd-run-ticket.md vers
// prompts/*.md. AUCUNE assertion ne mesurait cette taille : le skill pouvait
// réabsorber tout ce qui venait d'en sortir — y compris par recopie d'un mode
// d'emploi — sans qu'un seul test ne bouge (seule la famille 6 de
// impl-templates-coherence.test.js l'attrape, et seulement sur cinq ancres
// nommées).
//
// Ce fichier est DÉDIÉ, et c'est délibéré : rehausser un plafond doit être une
// édition d'UNE ligne, visible dans le diff, pas une chirurgie au milieu d'un
// fichier de 1 600 lignes. SKILL-26, SKILL-28 et SKILL-31 écrivent tous dans ce
// skill — chacun contredira le plafond et devra le RE-MESURER dans son propre
// commit. C'est le comportement voulu (D8), pas un accident.
//
// ⛔ Ce que ce fichier n'est PAS : une cible de taille. D9 — le plafond est un
// constat, pas un objectif. Aucun pourcentage de réduction n'est promis.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import { mdRecursifs } from './helpers/md-recursifs.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.join(__dirname, '..');

const SKILL_FILE = 'commands/sdd-run-ticket.md';
const PROMPTS_DIR = 'prompts';
// SKILL-54 : destination du chargement paresseux — les sections du skill dont
// la lecture est CONDITIONNELLE (blocs cross-repo, corps de l'agrégation en
// dosage `deep`). Distinct de `prompts/` par son LECTEUR : `steps/` est lu par
// l'orchestrateur lui-même, `prompts/` par les sous-agents. C'est cette
// distinction qui fait que ce ticket ne rouvre pas S3 ci-dessous.
const STEPS_DIR = 'steps';
// SKILL-91 : distinct des trois autres par son LECTEUR — SKILL_FILE, PROMPTS_DIR
// et STEPS_DIR ne sont lus que DANS un cycle /sdd-run-ticket (orchestrateur ou
// sous-agent selon le fichier). `CLAUDE.md` est chargé par le harnais à CHAQUE
// session, de CHAQUE projet, cycle ou pas — et il est en plus injecté dans le
// contexte de chaque sous-agent spawné (`prompts/reviewer.md`, Étape 1). Voir
// PLAFOND_CLAUDE_MD ci-dessous.
const CLAUDE_FILE = 'CLAUDE.md';
// SKILL-97 : destination de la méthode de maturation, sortie de `CLAUDE.md`.
// Distinct des quatre autres par son DÉCLENCHEUR — `rules/*.md` n'est chargé ni
// par une session (comme CLAUDE.md), ni par un cycle /sdd-run-ticket (comme
// SKILL_FILE/PROMPTS_DIR/STEPS_DIR), mais à la LECTURE d'un fichier qui matche
// le glob de son frontmatter `paths:`. Voir PLAFOND_RULES ci-dessous.
const RULES_DIR = 'rules';

// --- Les cinq constantes, avec leur date et leur commit de mesure -----------

// Octets (LF) de commands/sdd-run-ticket.md.
// Re-mesuré le 2026-08-25 (SKILL-66, après gate de reprise) : § Règles
// strictes gagne une exception documentée au `--only` — le seul geste
// exempté, le dé-suivi d'un fichier (`git rm --cached`), avec sa séquence
// prescrite et son assertion bloquante (`git diff --cached --name-status`
// doit rendre EXACTEMENT une ligne `D` + TABULATION + `<chemin>` — corrigé en
// gate : `--name-status` sépare par une tabulation, PAS deux espaces, format
// de `git status --short`). Le bullet précédent ("checkout live") gagne aussi
// le rappel littéral `(--only)` de l'Étape 5.5, pour que la référence
// "la règle générale ci-dessus" désigne un texte réellement présent au-dessus
// (findings 1/7 de la gate de reprise). Franchissement voulu (D8) :
// specs/skill-66.md, § Décision, D4 place la prescription précisément là,
// dans le texte qui porte déjà le régime du checkout live.
// Avant correctifs de gate : 85325. Avant SKILL-66 : 83869 (SKILL-64,
// prescription du titre d escalade).
// Re-mesuré le 2026-08-24 (SKILL-54), À LA BAISSE — le seul motif de baisse
// admis : du contenu a RÉELLEMENT quitté le fichier. Les corps de quatre
// sections dont la lecture est CONDITIONNELLE (Étapes 4.5, 5.7, « Variante
// cross-repo » — jamais lues en mode « même repo » ; Étape 6.4.5 — jamais lue
// en dosage `light`) sont partis dans `steps/*.md`, que l'orchestrateur lit
// LUI-MÊME, une fois, une fois la condition connue. Chaque titre garde un
// pointeur d'une poignée de lignes ; les CINQ blocs `APPEL:` restent ici.
// ⛔ Hors de ce cas — du contenu qui quitte le fichier, dans le commit qui l'en
// sort — ce plafond ne se baisse JAMAIS : il n'est pas une cible (D9), et le
// gain ci-dessous est un constat, pas un objectif (specs/skill-54.md, D4).
// Le chiffre a REMONTÉ de 82036 à 83035 pendant la gate de revue de ce même
// ticket, et c'est légitime : chaque pointeur a gagné la commande de résolution
// `homedir()` (convention du dépôt — un `$HOME/…` littéral n'est pas un chemin
// que l'outil `Read` accepte, donc chaque cycle cross-repo s'arrêtait), et le
// pointeur de 6.4.5 a récupéré la prescription complète du chemin `light`, que
// le premier jet avait laissée partir dans le fichier que ce chemin-là n'ouvre
// jamais. Correction d'un défaut introduit par ce ticket, pas contenu neuf.
// Avant SKILL-54 : 87135 (SKILL-56), que le fichier atteignait EXACTEMENT —
// marge nulle.
// Re-mesuré le 2026-08-23 (SKILL-56) : § Étape 6.8 gagne un paragraphe disant
// que le `ref` d'un finding est relevé AVANT le rebase de `/send` (donc peut
// ne plus désigner le commit livré), et nommant le champ qui le constate
// (`shaReachableFromBranch`, aux côtés de `refVerified`) ; § « Note sur les
// agents parallèles » / Doctrine de frontière de session — le prérequis de
// mesure ne dit plus que ce champ manque : il existe désormais, la condition
// de retrait attend une population de cycles, pas un instrument, et la
// limite du champ (ne couvre pas `<sha_final>` lui-même) est écrite pour ne
// pas laisser croire que ce défaut-là est fermé. Franchissement voulu (D8) :
// clôture de trois escalades E1 (SKILL-46 findings 8/9, SKILL-53 finding 1).
// Avant SKILL-56 : 86319 (SKILL-53, après correctifs de gate de reprise).
// Sans marge : un plafond avec du mou n'attrape pas le premier paragraphe qui
// revient.
// Re-mesuré le 2026-08-25 (SKILL-64, reprise sur findings de revue) : § Étape
// 6.6.5 gagne la prescription D1 (le titre du `###` d une escalade commence
// par son tag `E1`/`E3`/`E1/E3`, éventuellement suffixé) avec son exemple, ET
// une phrase fixant la PROFONDEUR de ce titre (niveau 3, jamais `##` ni
// `####` — finding 6 de la revue) : la moitié « producteur » qui fixe ce que
// `backlog escalations` (BLG-08) infère aujourd hui sans garantie, sur les
// deux axes (position du tag, profondeur du titre). Franchissement voulu
// (D8) : ce ticket AJOUTE une consigne, ce n est pas de la prose recopiée.
// Avant SKILL-64 : 83035 (SKILL-54).
// Re-mesuré le 2026-08-25 (SKILL-70, corrige une escalade E1 de SKILL-66) :
// le bullet "Exception au `--only`" gagne une PRÉ-assertion (ligne 0,
// `git diff --cached --name-status` DOIT rendre VIDE, jouée AVANT le
// `rm --cached`) et une issue de secours nommée et bornée (`git -C "$MAIN"
// reset -- <chemin>`, seule forme autorisée si l'assertion post-`rm` échoue
// malgré la ligne 0), plus la raison — désormais écrite ici — pour laquelle
// le geste reste dans le checkout live (specs/skill-70.md, § Cause racine :
// sorti vers un worktree, un `merge --ff-only` sur un live propre supprime le
// fichier). Franchissement voulu (D8) : ce ticket AJOUTE une prescription,
// ce n'est pas de la prose recopiée. Avant SKILL-70 : 85499 (SKILL-64).
// Re-mesuré le 2026-08-25 (SKILL-70, correctifs de la gate de reprise) : les
// quatre lignes de la séquence sont désormais numérotées (`# 0.` / `# 1.` /
// `# 2.` / `# 3.`, finding 3) — la prose renvoie à « la ligne 2 » au lieu de
// l'ambiguë « la ligne du milieu » une fois le bloc passé à quatre lignes —
// et le bullet "checkout live" pointe désormais vers l'exception bornée de
// `reset` (finding 4), pour que son interdit absolu n'induise plus en erreur
// l'opérateur qui a précisément besoin de l'issue de secours. Avant ce
// correctif : 86649 (SKILL-70, premier jet).
// Re-mesuré le 2026-08-25 (SKILL-74, arbitrage de l'escalade E1 finding 4 de
// SKILL-66) : le bullet "Exception au `--only`" perd l'issue de secours
// `git reset -- <chemin>` que SKILL-70 avait ajoutée (écartée à l'arbitrage —
// specs/skill-66.md, § D3) et gagne, à la place, la justification de l'ordre
// de la pré-assertion et l'écriture explicite de la fenêtre résiduelle
// désormais assumée sans geste de réparation ; le bullet "checkout live" perd
// symétriquement son renvoi vers cette exception, `reset` y redevenant
// interdit sans réserve. Franchissement voulu (D8) : la prose qui justifie et
// documente n'est pas de la prose recopiée. Avant SKILL-74 : 86779 (SKILL-70).
// Re-mesuré le 2026-08-25 (SKILL-74, correctifs de la gate de reprise —
// findings 1 et 6) : la fenêtre résiduelle unique gagne une SECONDE fenêtre
// distincte (entre la ligne 2 et le commit de la ligne 3, héritée de
// SKILL-70 § C5 et réintroduite après avoir été retirée par erreur en
// premier jet), avec un rendu honnête du cas résiduel de la fenêtre 0→1 (il
// reproduit le symptôme d'origine, sans « moyens ordinaires » inventés).
// Avant ce correctif : 87592 (SKILL-74, premier jet).
// Re-mesuré le 2026-08-27 (SKILL-76) : la puce "Vérifie les `corrigé (<sha>)`"
// de l'Étape 6.6 retire la note fausse (« la commande sort en erreur » après
// un `--amend` — mesuré faux, specs/skill-76.md § Symptôme) et gagne le
// prédicat `git merge-base --is-ancestor "<SHA_IMPL>" HEAD`, joué AVANT toute
// exploitation de la plage, puis les deux régimes qu'il distingue (« ancêtre »
// : la plage garde son rôle ; « amendé/réécrit » : la plage n'est PAS lue, le
// SHA annoncé doit être `HEAD`, vérifié sur `show --stat HEAD`). Franchissement
// voulu (D8) : ce ticket AJOUTE une prescription (le prédicat et ses deux
// régimes), ce n'est pas de la prose recopiée. Avant SKILL-76 : 88442
// (SKILL-74, correctifs de la gate de reprise).
// Re-mesuré le 2026-08-27 (SKILL-76, correctifs de la gate de reprise —
// finding 1) : le prédicat gagne un avertissement sur l'exit 128
// (`<SHA_IMPL>` inconnu du dépôt interrogé, ex. mauvais `<WORKTREE_IMPL>`
// substitué) — un 128 lu comme « pas 0 » certifierait le `HEAD` d'un arbre
// étranger, mesuré au banc le jour même. Ce n'est pas un troisième régime :
// une issue d'arrêt avant les deux régimes existants. Franchissement voulu
// (D8) : prescription ajoutée contre une confusion réelle, pas de la prose
// recopiée. Avant ce correctif : 89298 (SKILL-76, premier jet).
// Re-mesuré le 2026-08-27 (SKILL-77, premier jet) : le § « Doctrine de
// frontière de session » retire la promesse fausse « attend une population
// de cycles, pas un instrument » et gagne, à la place, le constat que la
// condition de retrait N'EST PAS applicable. Avant ce correctif : 90031
// (SKILL-76, correctif de la gate de reprise).
// Re-mesuré le 2026-08-27 (SKILL-77, correctifs de la gate de reprise —
// findings 1, 2, 5, 6, 7, 8) : la justification n'est plus dupliquée mot pour
// mot dans le paragraphe (elle payait deux fois le même argument, findings 7
// et 8) et devient correcte pour la quantité que le déclencheur nomme
// réellement — non plus seulement « ancêtre de `main` », mais « une branche
// de ticket se coupe depuis `main`, donc en hérite » (finding 5) ; la phrase
// qui présentait le sha_final non couvert comme « un manque ouvert à
// ticketer » est retirée (finding 2, elle rouvrait l'issue que ce ticket
// ferme) ; et une clause désigne désormais le déclencheur qui suit comme
// **non exécutable en l'état**, sans toucher à son texte (finding 1 — sans
// elle, un lecteur qui vient de lire « shaReachableFromBranch existe
// désormais » applique le déclencheur comme une procédure, le symptôme même
// du ticket). Franchissement voulu (D8) : ces clauses sont neuves, la
// duplication qui gonflait le premier jet en a été retirée. Avant ce
// correctif : 90364 (SKILL-77, premier jet).
//
// Re-mesuré le 2026-08-28 (SKILL-90) : l'Étape 6.6.5 gagne sa seconde source
// de déclenchement (une escalade de spec déclarée en première passe, D3), et
// l'Étape 6.6 gagne l'avertissement qui interdit d'ajouter cette escalade à
// l'équation `U uniques = U disposés` — une ligne distincte, hors équation.
// Avant SKILL-90 : 90513.
//
// Re-mesuré le 2026-08-28 (SKILL-90, gate de revue, findings 1/2/4) : le
// gabarit du registre (Étape 6.6) et son exemple gagnent la ligne littérale
// `Escalade de spec (première passe)` que la prose leur prescrivait sans la
// leur donner ; le § « Contenu requis » de l'Étape 6.6.5 se bifurque en deux
// listes (source « registre » vs source « première passe », qui n'a ni
// numéro de finding ni gate) ; et l'Étape 6.2 gagne l'exception qui laisse
// l'Étape 6.6.5 s'exécuter en dosage `none` quand la seconde source est
// seule à déclencher. Avant cette reprise : 91069.
//
// Re-mesuré le 2026-08-28 (SKILL-80) : la puce « Vérifie les `corrigé (<sha>)` »
// de l'Étape 6.6 change d'ANCRE — l'ensemble des SHA légitimes devient
// `main..HEAD` (les commits propres à la branche du ticket), et le contenu se
// vérifie sur le SHA ANNONCÉ, plus sur la pointe. La construction à deux régimes
// posée par SKILL-76 disparaît (le prédicat reste, réduit au détecteur d'exit
// 128), ce qui RETIRE du texte ; ce qui en ajoute, et fait le solde net (+138),
// c'est la justification neuve du nouveau critère d'appartenance : pourquoi un
// SHA hors plage n'est pas une correction (trop ancien, ou emprunté à un
// voisin), et pourquoi la pointe n'est pas le bon commit (un `chore(backlog):
// new <id>` licite, commité après un amend au titre d'un finding E2, l'occupe —
// c'est le cas où l'ancien contrôle accusait un travail correct,
// specs/skill-80.md § Symptôme). Franchissement voulu (D8) : prescription
// remplacée et justifiée, pas de la prose recopiée. Avant SKILL-80 : 93048,
// que le fichier atteignait EXACTEMENT — marge nulle.
//
// Re-mesuré le 2026-08-28 (SKILL-80, gate de revue, finding 1) : la puce gagne la
// SECONDE borne que l'appartenance à `main..HEAD` ne donnait pas. `<SHA_IMPL>`
// est MEMBRE de cette plage tant que le commit relu reste atteignable — le cas
// ordinaire, celui où l'implémenteur AJOUTE son commit de correction — alors
// qu'il ne peut porter aucune correction, étant le commit dont les findings sont
// sortis. L'ancienne plage `<SHA_IMPL>..HEAD` l'excluait gratuitement (sortie
// vide) ; le premier jet de ce ticket avait donc rouvert, sur le régime le PLUS
// FRÉQUENT, le trou que le ticket ferme sur les autres. Le ⛔ ajouté nomme
// l'exclusion et dit POURQUOI elle existe — une borne sans raison se fait retirer
// au ticket suivant. Franchissement voulu (D8) : prescription qui manquait, dont
// l'absence était un trou de contrôle mesuré au banc (`main..HEAD` contient
// 9afaf3b ; `<SHA_IMPL>..HEAD` rend une sortie vide). Avant cette reprise :
// 93186 (SKILL-80, premier jet).
//
// Rehaussé le 2026-08-31 (SKILL-94, D3) : la puce « Source « registre » » de
// l'Étape 6.6.5 passe de quatre à CINQ éléments requis — le cinquième étant le
// diagnostic de méthode qu'une escalade E1 doit porter pour être refermée
// (quel contrôle de la maturation aurait dû l'attraper : un numéro 1 à 7, ou
// `aucun`). Franchissement voulu (D8) : prescription qui manquait, pas de la
// prose recopiée — sans elle, une escalade se referme sans que rien ne remonte
// vers la méthode qui l'a laissée passer. Avant SKILL-94 : 93805, que le
// fichier atteignait EXACTEMENT.
//
// Re-mesuré le 2026-08-31 (SKILL-94, gate de revue, finding 1) : le premier jet
// demandait à l'orchestrateur l'id d'un `SKILL-NN` qu'AUCUNE étape n'ouvre — le
// `CLAUDE.md` global attache cette ouverture à la FERMETURE de l'escalade, hors
// gate, et en cross-repo elle viserait le backlog d'un AUTRE dépôt. La puce dit
// désormais qu'il écrit la réponse, pas le ticket, et lui interdit d'inventer
// un id. Franchissement voulu (D8) : un interdit qui manquait, dont l'absence
// forçait soit un placeholder littéral lu comme une référence réelle, soit une
// escalade non conforme aux cinq éléments. Avant cette reprise : 94209
// (SKILL-94, premier jet).
//
// Re-mesuré le 2026-09-02 (SKILL-98, D10) : la cellule `maturing` de l'Étape 1.5
// nomme désormais `/mature TICKET-ID` en tête, la commande CLI restant derrière
// en équivalent — UNE ligne, +38 octets. Franchissement voulu (D8) : le verbe qui
// débloque l'utilisateur existe enfin, et ce message d'arrêt est le seul endroit
// du cycle où quelqu'un de bloqué l'apprend. Avant SKILL-98 : 94775, que le
// fichier atteignait EXACTEMENT (marge nulle, doctrine SKILL-91/93).
//
// Re-mesuré le 2026-09-03 (SKILL-103, D4, puis gate de reprise finding nº 4 et
// nº 7) : la phrase du § Prérequis de mesure qui disait « `shaVerified`
// constate seulement que le SHA existe dans le dépôt » induisait la lecture
// fausse du § Symptôme de specs/skill-103.md — réécrite deux fois (D4, puis à
// la reprise pour ne plus contredire la phrase voisine « déjà au vert sur la
// quasi-totalité ») pour nommer les deux modes disjoints d'un `false` (« SHA
// mal formé » / « SHA absent du dépôt ») et le champ `shaVerifiedReason` qui
// les distingue, sans jamais nier que `shaVerified` vaut `true` sur la
// majorité des cycles. Franchissement voulu (D8) : corriger une phrase qui
// induit une lecture fausse sur la surface que l'orchestrateur lit.
//
// ⚠️ Ce fichier N'EST PAS exempté ici, malgré le ⛔ de D4 (« exempté […] jamais
// `tools/` ni `__tests__/`. Ne rien y ajouter ») : cette exemption couvre le
// fait de ne pas ÉTENDRE ce plafonnement à `tools/`/`__tests__/`, elle ne
// dispense pas de RÉAGIR quand un ticket touche légitimement une surface déjà
// plafonnée ici (`commands/`) — exactement le cas de D4 lui-même. § Vérification
// de specs/skill-103.md n'annonçait qu'un seul rouge attendu
// (`sdd-telemetry-coherence.test.js`) ; ce second rouge, sur ce fichier-ci,
// était donc **prévisible mais non nommé** — corrigé par ce commentaire, geste
// que le message d'échec du test prescrit lui-même (« re-mesure et rehausse
// PLAFOND_SKILL dans TON commit »).
// Avant cette reprise : 95066. Avant SKILL-103 (D4) : 94813, que le fichier
// atteignait EXACTEMENT (marge nulle, doctrine SKILL-91/93).
//
// Rehaussé le 2026-09-04 (SKILL-105, D1 + D2b) : l'Étape 6.6.5 gagne sa
// TROISIÈME source de déclenchement — le constat que l'orchestrateur forme
// lui-même à l'Étape 6.6 — avec le paragraphe ⛔ de ses TROIS conditions
// cumulatives (ancrage, défaut d'autorité, péremption) et sa puce de contenu à
// cinq éléments ; l'Étape 6.6 gagne la ligne `Constat d'orchestrateur` au
// gabarit du registre (plus son exemple au § Cas d'usage typique), l'extension
// de la puce « hors équation » aux DEUX lignes hors registre, et la CELLULE du
// geste de portée conventionnelle (`escaladé — E1`, avec son motif et le
// caractère voulu du déclenchement de 6.6.5) ; l'Étape 6.2 gagne la borne qui
// dit pourquoi la troisième source n'a aucun objet en dosage `none`.
// Franchissement voulu (D8) : trois prescriptions qui manquaient, dont deux
// fermaient un trou EXERCÉ (trois escalades écrites hors contrat, un finding
// sans cellule) — pas de la prose recopiée. Le geste est écrit ICI, dans
// `commands/`, et c'est ce que `SKILL-104 · E1 (finding 1)` avait écarté au
// motif que « D3 gèle ce plafond » : l'objection tombe avec ce rehaussement.
// Re-mesuré avec l'instrument du dépôt (`npx vitest run skill-size-ceiling`)
// APRÈS rédaction définitive, jamais estimé par delta. Avant SKILL-105 : 95291,
// que le fichier atteignait EXACTEMENT (marge nulle, doctrine SKILL-91/93).
//
// Re-mesuré une SECONDE fois le 2026-09-04, à la reprise sur findings du même
// ticket (99923 → 100203) : la puce « hors équation » retrouve le DÉCLENCHEUR
// que son extension avait fait disparaître — une ligne par ligne du gabarit,
// sans quoi rien ne dit sur laquelle porter le résumé (finding 2) — et le
// désaveu de gabarit du § 6.6.5 compte désormais TROIS listes de contenu au
// lieu de deux (finding 1). Même instrument, même règle : la valeur est celle
// que le message d'échec a rendue, jamais un delta estimé.
//
// Rehaussé le 2026-09-05 (SKILL-111) : l'Étape 6.5 troque le message de reprise
// `SendMessage` — un verbe qui N'EXISTE PAS sur la seule surface de travail
// réelle, en refus annoncé comme en absence muette — contre le bloc d'appel
// `<!-- APPEL:impl-fix -->` d'un correcteur NEUF, avec ses paramètres `Agent`
// (sans `isolation`, dans les deux modes) et sa liste fermée de six
// substitutions ; l'Étape 6 perd le paragraphe qui verrouillait ce verbe et
// gagne ce qu'il faut garder à sa place (nom du mode d'emploi envoyé,
// `<WORKTREE_IMPL>`) ; l'Étape 6.6 gagne la ligne `Régime de correction` au
// gabarit du registre, sa puce de prescription et son exemple au § Cas d'usage
// typique. Franchissement voulu (D8) : c'est un point unique de défaillance qui
// disparaît, pas de la prose ajoutée — l'étape était la SEULE du skill dont le
// mécanisme n'avait qu'un verbe, et l'arrêt y laissait des findings constatés
// et non disposés. Re-mesuré avec l'instrument du dépôt (`npx vitest run
// skill-size-ceiling`) APRÈS rédaction définitive, jamais estimé par delta.
// Avant SKILL-111 : 100203, que le fichier atteignait EXACTEMENT (marge nulle,
// doctrine SKILL-91/93). Le total inclut l'avertissement sur la `description`
// du second lancement, écrit APRÈS un premier passage de la suite (102537 →
// 102954) : `description` est le seul champ d'où `baseline.mjs` tire
// l'identifiant de ticket d'un lancement, et l'Étape 6.5 en crée désormais un
// SECOND — une description « parlante » l'aurait rendu non attribué, donc
// aurait fait compter à l'Étape 6.8 un cycle sans ticket. Correction de
// comportement, pas de la prose ajoutée sans raison.
// Re-mesuré le 2026-09-05 (SKILL-111, gate de revue — findings 7, 8, 9, 10) :
// le GESTE « reprendre l'implémenteur » quitte le skill, pas seulement le verbe
// `SendMessage` que le premier jet avait seul cherché. Le titre de l'Étape 6.5
// (« Reprise de l'implémenteur ») contredisait son propre corps et l'Étape 6 ;
// le récapitulatif « Procéder ? » — le seul texte que l'utilisateur lit avant
// de valider — annonçait encore « Le reprendre » ; l'arrêt de l'Étape 6.4
// disait « ne reprends pas l'implémenteur » et gagne à la place la valeur de
// registre qui lui manquait ; la puce des dispositions manquantes ordonnait
// « une reprise de plus » que plus aucun verbe n'accomplissait, et nomme
// désormais le bloc `<!-- APPEL:impl-fix -->` qu'elle rejoue. La ligne
// `Régime de correction` passe de deux valeurs à TROIS — le registre d'un
// arrêt à l'Étape 6.4 (`U > 0`, aucun correcteur lancé) n'était descriptible
// par aucune des deux. Franchissement voulu (D8) : chaque ajout ferme un
// renvoi périmé PAR ce ticket, pas de la prose recopiée. Avant ce correctif :
// 102954 (SKILL-111, premier jet).
//
// ⚠️ Les blocs `APPEL:` du skill sont SIX depuis ce ticket, pas cinq : les
// entrées datées ci-dessus (SKILL-54, 2026-08-24) en comptent cinq — état de
// LEUR date, jamais réécrit. D3 de `specs/skill-54.md` dit où ils vivent (dans
// le skill), il n'en plafonne pas le nombre.
//
// Rehaussé le 2026-09-05 (SKILL-112) : la `description` du lancement de
// l'Étape 6.5 gagne le suffixe littéral `(correction)`, et la clause qui
// l'entourait est RÉÉCRITE — elle ordonnait « `description` reste
// `SDD <TICKET-ID>`, mot pour mot celle de l'Étape 6 », soit l'ordre CONTRAIRE
// de ce que ce ticket prescrit ; la laisser à côté de la nouvelle aurait mis
// dans le même fichier un ordre et son contraire à dix lignes d'écart. La
// clause dit désormais les deux choses qu'un lecteur ultérieur doit avoir pour
// ne pas la supprimer : le suffixe MARQUE le lancement pour la mesure de
// l'Étape 6.8 (sans lui, `spawnIndex`/`prompt`/`tokensAtSpawn` désignent le
// correcteur au lieu du cycle), et il ne casse pas l'attribution du ticket
// (`TICKET_ID_FROM_DESCRIPTION_RE` s'arrête au premier blanc). Franchissement
// voulu (D8) : c'est un enregistrement plausible et faux qui cesse d'être
// écrit, pas de la prose ajoutée — et la clause est gardée par un test
// (`review-log-wiring-coherence.test.js`, SKILL-112), donc sa disparition
// rougirait. Re-mesuré avec l'instrument du dépôt APRÈS rédaction définitive,
// jamais estimé par delta. Avant SKILL-112 : 103801.
//
// Rehaussé le 2026-09-11 (SKILL-120, qui traite l'escalade E1 finding 1 de
// specs/skill-119.md) : le § « Comment » de l'Étape 6.6.5 se SCINDE en deux
// régimes explicites. En `cross-repo`, l'orchestrateur écrit et commite
// lui-même — les deux commandes `git -C` d'avant, inchangées. En `same-repo`,
// il ne le PEUT PAS : `<WORKTREE_IMPL>` y vaut `<racine>/.claude/worktrees/
// agent-*`, la géométrie que le harnais refuse à l'écriture — d'où le calcul
// d'un `<CHEMIN_ESCALADE>` hors dépôt à suffixe neuf, le spawn d'un sous-agent
// ré-ancré (`sdd-escalade`, sans `isolation` ni `model`) et son bloc d'appel
// `<!-- APPEL:escalade -->` (le SEPTIÈME du skill) avec sa liste fermée de
// cinq substitutions ; puis, dans les deux régimes, la vérification du commit
// par l'orchestrateur et le STOP PUBLIANT qui affiche l'entrée en entier quand
// elle n'a pas pu être écrite. Franchissement voulu (D8) : sans ces
// prescriptions, une escalade `same-repo` n'est écrite NULLE PART et meurt
// avec la session — exactement la « péremption » (condition 3) que cette étape
// existe pour empêcher. Ce n'est pas de la prose recopiée : c'est un chemin
// injouable qui devient jouable. Re-mesuré avec l'instrument du dépôt (`npx
// vitest run skill-size-ceiling`) APRÈS rédaction définitive, jamais estimé
// par delta. Avant SKILL-120 : 104320, que le fichier atteignait EXACTEMENT
// (marge nulle, doctrine SKILL-91/93).
//
// ⚠️ Les blocs `APPEL:` du skill sont SEPT depuis ce ticket : les entrées
// datées ci-dessus en comptent cinq (SKILL-54) puis six (SKILL-111) — état de
// LEUR date, jamais réécrit. D3 de `specs/skill-54.md` dit où ils vivent, il
// n'en plafonne pas le nombre.
//
// Rehaussé le 2026-09-11 (SKILL-120, findings 2, 4 et 5 de la gate) : le point
// 2 du régime `same-repo` gagne l'OUTIL de l'écriture (`Write`) et sa raison —
// une entrée d'escalade cite du code, qu'un `echo "…"` ou un `<<EOF` non quoté
// ampute en silence, et le sous-agent la recopie telle quelle puisque recopier
// sans juger est son contrat (même garde que `prompts/reviewer.md` pour
// `<CHEMIN_RAPPORT>`) — puis le cas de PLUSIEURS entrées dans un même cycle
// (un fichier, un spawn, un commit, tag `E1/E3`), que la même section prévoyait
// déjà côté titres sans que le canal neuf le porte. Le STOP publiant, enfin,
// réserve au seul `same-repo` la mention de `<CHEMIN_ESCALADE>` : en
// `cross-repo` ce fichier n'existe pas, et le bullet faisait publier un
// placeholder ou inventer un chemin. Franchissement voulu (D8) : trois trous
// par lesquels le texte de l'escalade se perd, dans le dispositif même qui
// existe pour qu'il survive. Re-mesuré avec l'instrument du dépôt (`npx vitest
// run skill-size-ceiling`) APRÈS rédaction définitive, jamais estimé par delta.
// Avant cette passe : 109950.
//
// ABAISSÉ le 2026-09-12 (SKILL-122) — premier mouvement de ce plafond vers le
// BAS, et le seul sens qui n'a aucune garde automatique : S2 assert en
// `toBeLessThanOrEqual`, donc oublier de le baisser après un retrait ne rougit
// nulle part. Re-mesuré avec l'instrument du dépôt (`npx vitest run
// skill-size-ceiling`) APRÈS rédaction définitive, jamais estimé par delta.
// Ce qui est SORTI : le corps de l'Étape 6.6.5 — les deux régimes d'écriture,
// la vérification du commit, le contenu requis par source, la forme du titre du
// `###` — parti dans `steps/escalades.md` (chargement paresseux, cinquième
// entrée de `SECTIONS_DEPLACEES` dans `commands-shape-coherence.test.js`).
// Ce qui RESTE : le titre de l'étape (les renvois « Étape N » le résolvent), sa
// condition de déclenchement aux trois sources — condensée mais ENTIÈRE, car un
// pointeur qui ne dit pas QUAND lire fait ouvrir le fichier « pour voir » à
// chaque cycle et la compression tombe à zéro —, le bloc
// `<!-- APPEL:escalade -->` avec sa liste FERMÉE de substitutions (D3 de
// specs/skill-54.md : aucun bloc `APPEL:` ne vit dans `steps/`) et la phrase de
// queue qui renvoie au registre et à l'Étape 7. ⛔ Ce n'est pas une cible de
// taille (D9) : c'est un constat après retrait. L'Étape 6.8, elle, NE sort pas —
// elle s'exécute à 100 % des cycles, et le commentaire de PLAFOND_STEPS
// ci-dessous dit pourquoi y verser de la prose inconditionnelle ne comprimerait
// rien. Avant SKILL-122 : 111578, que le fichier atteignait EXACTEMENT (marge
// nulle, doctrine SKILL-91/93).
//
// Re-mesuré le 2026-09-12 (SKILL-122, findings 9 et 10 de la gate) : 98206 →
// 98434. La condensation du ⛔ de déclenchement avait AMPUTÉ la condition sur
// deux points — le motif du cas nul, supprimé du dépôt au lieu d'être déplacé,
// et le fichier porteur du § de la seconde source, devenu introuvable — que D3
// interdit nommément d'amputer ; et l'introduction du bloc `APPEL:escalade`
// resté sous le pointeur ne disait pas qu'il RESTE là, alors que le pointeur
// jumeau de l'Étape 6.4.5 en a l'obligation explicite (finding 7). Les 228
// octets rendent ces trois choses au pointeur, qui tient en 20 lignes non
// vides. Le retrait net de ce ticket reste de 13144 octets. Re-mesuré avec
// l'instrument du dépôt (`npx vitest run skill-size-ceiling`) APRÈS rédaction
// définitive, jamais estimé par delta.
//
// Rehaussé le 2026-09-13 (SKILL-123) : 98434 → 102214. CE QUI EST ENTRÉ, et
// pourquoi — quatre ajouts, tous des PRESCRIPTIONS, aucune prose de confort ni
// mode d'emploi recopié (c'est ce que ce plafond existe pour attraper) :
// (1) § Étape 6.6 — la quatrième disposition `écarté — hors critère` : sa cellule
//     dans la puce des dispositions, l'exigence que sa justification CITE un
//     constat (`fichier:ligne`, ou une commande et ce qu'elle rend), et la clause
//     de NON-CONFUSION avec le geste de portée conventionnelle, qui reste
//     `escaladé — E1`. Sans cette dernière, la cellule neuve périmerait
//     l'arbitrage de SKILL-105 (D2b) au commit suivant.
// (2) § Étape 6.6 — la puce Contrôle gagne son SECOND motif de rejeu (une
//     disposition présente mais informe) : sa clause d'origine, bornée aux
//     numéros « restés sans disposition », ne couvrait pas un `écarté` informe,
//     qui A une disposition. Sans cet élargissement, le contrôle de forme de D1
//     n'aurait aucun geste.
// (3) § Étape 6.6 — la colonne `Sévérité` du registre, avec le MOTIF de sa
//     position (l'ordre des colonnes épouse celui des champs de `--finding`) :
//     une divergence d'ordre entre les deux artefacts que l'orchestrateur lit et
//     écrit est un décalage silencieux.
// (4) § Étape 6.8 — la grammaire à six champs, son exemple littéral, l'énuméré
//     fermé de `severite`, et la conduite de l'ORCHESTRATEUR quand la sévérité
//     est absente (champ vide, cellule à `—`, ⛔ jamais `mineur` par défaut).
// (5) § Règles strictes — la puce « Aucun finding n'est rejeté en silence » est
//     RÉÉCRITE, et elle GROSSIT : 254 → 619 octets, +365 (4 lignes → 8, mesuré
//     sur `git show main:commands/sdd-run-ticket.md`). L'énumération des cases
//     (E1/E2/E3) y est bien RETIRÉE — son domicile est le mode d'emploi de
//     l'implémenteur, une troisième copie divergerait —, mais ce qui la remplace
//     est plus long qu'elle : la gravité qui se CONSTATE (le relecteur la pose)
//     sans décider d'aucune disposition, plus le ⛔ qui NOMME le domicile de la
//     liste pour que personne ne l'y recopie.
//     ⛔ Ce poste est une ADDITION, pas une soustraction. Le dire faux coûterait
//     au suivant : reconstituer ce franchissement à partir des postes déclarés
//     laisserait ~365 octets inexpliqués, qu'il irait chercher dans un fichier
//     n'ayant pas bougé — ou qu'il prendrait pour une marge récupérable ici,
//     qui n'existe pas.
// ⚠️ Valeur DISPUTÉE, et c'est écrit : specs/skill-122.md § Problème déclare que
// trois tickets de la vague (SKILL-123, SKILL-125, SKILL-126) écrivent dans ce
// fichier. Celle-ci peut donc être périmée par un voisin livré entre le commit et
// le merge — geste prescrit : re-jouer `npx vitest run skill-size-ceiling` APRÈS
// le rebase de `/send`, avant le push ; si rouge, re-mesurer et ajouter un commit.
// ⛔ Ne PAS pré-additionner la croissance d'un voisin non livré : ce serait figer
// une valeur allouée en premier-arrivé. Re-mesuré avec l'instrument du dépôt
// (`npx vitest run skill-size-ceiling`) APRÈS rédaction définitive, jamais estimé
// par delta.
//
// Re-mesuré le 2026-09-13 (SKILL-123, findings 2 et 4 de la gate) : 102214 →
// 103547. DEUX ajouts, tous deux § Étape 6.6 :
// (a) la puce Sévérité gagne le ⚠️ disant que l'appariement des deux colonnes
//     dans le GABARIT est croisé exprès et n'énonce aucune règle — les quatre
//     lignes d'exemple, elles, sont ré-appariées (un `corrigé` porte `mineur`,
//     un `écarté` porte `bloquant`, un `E2` n'a pas de sévérité). Le gabarit
//     modélisait exactement le rabattement que tout le ticket existe pour
//     empêcher, et c'est l'exemple qu'on recopie ligne à ligne.
// (b) la puce Contrôle gagne le ⛔ étendant `n'intègre pas` au SECOND motif. La
//     barrière d'origine était conditionnée au seul écart numérique ; un
//     `écarté` informe laisse l'équation boucler `✓`, donc le rejeu était
//     prescrit sans que rien n'interdise d'enchaîner l'Étape 6.7.
// Re-mesuré avec l'instrument du dépôt (`npx vitest run skill-size-ceiling`)
// APRÈS rédaction définitive, jamais estimé par delta.
//
// Re-mesuré le 2026-09-13 (SKILL-125) : 103547 → 106972. La marge était NULLE
// (103547 pour un plafond de 103547, mesuré à la maturation) : le franchissement
// n'était pas une éventualité. Les quatre étapes de la gate passent d'un jeu de
// commandes `git` jouées à la main à des appels de `tools/sdd/gate.mjs` dont le
// skill lit des CHAMPS, et cette réécriture AJOUTE plus qu'elle ne retire — cinq
// postes, tous dans `commands/sdd-run-ticket.md` :
// (1) § Étape 6.1 — l'exemple de JSON passe de cinq champs à douze (le verbe
//     `start` porte aussi le constat de 6.2), et l'étape gagne une CONDUITE
//     NEUVE : `found: true` mais `rangeCount: 0` → STOP, le worktree RÉSIDUEL
//     que la localisation retient sur le seul sujet de son `HEAD` (candidat
//     `memory/candidates/candidate-locate-designe-un-worktree-residuel.md`).
// (2) § Étape 6.2 — son bloc ```bash disparaît (le constat vient de l'appel de
//     6.1), mais la conduite « sortie non vide → stopper », d'une ligne, devient
//     `dirty !== false` avec ses trois champs, le ⛔ contre `dirty === true` (qui
//     laisserait passer le `null` — « je ne sais rien »), et la clause disant
//     qu'en dosage `none` le champ N'EST PAS LU. Net : addition.
// (3) § Étape 6.4 — deux commandes deviennent un appel, plus une section
//     « Substitutions résolues à cette étape » (garde F3), et la phrase « les
//     deux sont nécessaires » réécrite sur ses deux champs (`dirty` ET
//     `headIsShaImpl`), qui est ce qui porte le motif.
// (4) § Étape 6.6 — deux blocs ```bash deviennent un appel, et la doctrine de la
//     puce, qui reste ENTIÈREMENT dans le skill, gagne DEUX CONDUITES NEUVES sans
//     lesquelles un champ du contrat n'aurait pas de lecteur : `ancestry: "error"`
//     → STOP (même motif que `"unknown-object"`), et `rangeError` non nul → STOP
//     (sinon `range: null` rendrait tous les `corrigé` `inRange: false`, et
//     l'orchestrateur accuserait l'implémenteur de dispositions mensongères sur un
//     défaut d'outillage). Plus la phrase du court-circuit de D3.3.
// (5) § Règles strictes — la clause « la garantie réelle est le `git status
//     --porcelain` avant/après, que tu constates toi-même » devenait FAUSSE : elle
//     est réécrite en nommant l'outil que l'orchestrateur invoque, sans perdre ce
//     qu'elle porte (la consigne read-only du relecteur est déclarative).
// ⛔ Ces cinq postes sont des ADDITIONS NETTES, blocs ```bash retirés déduits.
// ⚠️ Valeur DISPUTÉE, comme la précédente : specs/skill-122.md § Problème déclare
// que trois tickets de la vague écrivent dans ce fichier. Geste prescrit
// inchangé — re-jouer `npx vitest run skill-size-ceiling` APRÈS le rebase de
// `/send`, avant le push ; si rouge, re-mesurer et ajouter un commit. ⛔ Ne PAS
// pré-additionner la croissance d'un voisin non livré.
//
// Re-mesuré le 2026-09-13 (SKILL-125, finding 2 de la gate) : 106972 → 108398.
// La marge était de nouveau NULLE (106972 pour un plafond de 106972). Deux
// postes, tous deux dans `commands/sdd-run-ticket.md` :
// (6) § Étape 6.4 — la garde D5 n'y lisait que `dirty` et `headIsShaImpl`, et
//     son message prescrit nommait une cause UNIQUE (« un relecteur a écrit »)
//     appuyée sur trois champs qui valent tous `null` quand le constat n'a PAS
//     PU être fait. `dirtyError` et `headError` — le second ajouté au contrat
//     par l'issue #4 du § Challenge — n'avaient alors AUCUN lecteur dans le
//     skill. L'étape gagne les deux causes séparées, symétriques de celles que
//     l'Étape 6.2 portait déjà seule.
// (7) § Étape 6.6 — la ligne `git status pendant la revue` du registre n'offrait
//     que `propre` et `A ÉCRIT — <ce qui a bougé>` : aucune des deux n'est vraie
//     sur un constat impossible, et l'orchestrateur n'avait donc que
//     l'accusation fausse à écrire. Le gabarit gagne sa troisième valeur, et sa
//     puce d'explication l'interdit de rabattre sur la deuxième.
// ⛔ Ces deux postes sont des ADDITIONS NETTES.
// ⛔ Ne pas BAISSER ce plafond si le fichier maigrit : un plafond n'est pas une
// cible (SKILL-27, D9), et l'assertion est un `toBeLessThanOrEqual`.
// Re-mesuré avec l'instrument du dépôt (`npx vitest run skill-size-ceiling`)
// APRÈS rédaction définitive, jamais estimé par delta.
//
// Re-mesuré le 2026-09-15 (SKILL-134, D12) : 108398 → 109491. La marge était
// de nouveau NULLE (108398 pour un plafond de 108398, constaté à la maturation
// avec `Buffer.byteLength` — la PREMIÈRE maturation de ce ticket avait mesuré
// en unités de code UTF-16 avec `.length` et annoncé 3584 octets de marge qui
// n'existaient pas ; c'est précisément la confusion contre laquelle ce fichier
// porte un test dédié). Le rehaussement n'était donc pas conditionnel : il
// était dû dès le premier octet ajouté. Trois postes, tous dans
// `commands/sdd-run-ticket.md`, et l'un d'eux SOUSTRAIT :
// (8) § Étape 5 — le récap se scinde en DEUX blocs (D1) : un bandeau
//     informatif, jamais interrogatif, toujours rendu ; et une gate bloquante
//     rendue seulement sur signal, avec sa liste FERMÉE d'un seul signal
//     (`cross-repo`, D2), sa règle d'arrêt écrite POSITIVEMENT (« oui » →
//     continuer, toute autre réponse, absence comprise → arrêter, D3) et ce
//     qu'« oui » autorise (D11). La prose « ⚠️ La ligne `Repo` n'est pas
//     cosmétique » est SCINDÉE, sa moitié « ne saute jamais l'Étape 5 »
//     restant attachée au bandeau. Addition nette.
// (9) § Étape 1.1 — la clause « attend une confirmation explicite, donc aucun
//     changement de repo n'a lieu en silence » devenait fausse en `same-repo`
//     (D10) : elle est conditionnée au mode, et le cas `same-repo` à racines
//     de chemin différentes — que cette même section admet — est nommé comme
//     celui qui change l'arbre affiché SANS armer de gate. Addition.
// (10) § Cas d'usage typique — le transcrit SAME-REPO perd sa ligne
//     `Procéder ? (oui / non)` et sa réplique `[utilisateur] oui` (D5) : sous
//     la règle nouvelle, ce lancement est le chemin nominal. ⛔ SOUSTRACTION,
//     et la seule : le transcrit CROSS-REPO de `steps/cross-repo.md` garde les
//     siennes — cross-repo EST le cas qui arme la gate (hors-scope ACTIF,
//     asserté positivement par `recap-bandeau-gate-coherence.test.js`).
// ⚠️ Valeur DISPUTÉE, et c'est écrit : specs/skill-134.md § D12 déclare que
// [SKILL-135](../specs/skill-135.md) ajoute des lignes de sortie au MÊME
// fichier sous le MÊME plafond à marge nulle. Règle posée là-bas et rappelée
// ici : **le second livré re-mesure**, sur l'état réel de `main` au moment de
// son commit. ⛔ Ne PAS pré-additionner la croissance du voisin non livré :
// ce serait figer une valeur allouée en premier-arrivé. Geste prescrit
// inchangé — re-jouer `npx vitest run skill-size-ceiling` APRÈS le rebase de
// `/send`, avant le push ; si rouge, re-mesurer et ajouter un commit.
//
// Rehaussé le 2026-09-25 (SKILL-135, D1/D2/D4) : 109491 → 110962. C'est le
// voisin annoncé par la note ci-dessus qui re-mesure, sur l'état réel de
// `main` (le grossissement de SKILL-134 était déjà intégré dans le point de
// départ). CE QUI EST ENTRÉ, tout dans `commands/sdd-run-ticket.md` :
// (1) § Étape 6.4 — le gabarit fermé `Intégrité : R = <R> · worktree intact ·
//     HEAD = <SHA_IMPL>`, la phrase qui en fait TOUT ce que l'étape rend sur
//     son chemin nominal (narratif renvoyé à l'Étape 6.6, enchaînement dans
//     le MÊME message), l'exclusion sur STOP, et `<R>` ajouté à la ligne
//     « Substitutions résolues à cette étape » existante (D1, P1).
// (2) § Règles strictes — la puce neuve « Où ton tour se termine — liste
//     fermée », ses cinq items (confirmation de l'Étape 4, gate de l'Étape 5,
//     `run_in_background: true`, STOP, fin de l'Étape 7) et la clause « hors
//     de ces cinq […] même message » avec le symptôme nommé (D2, P3).
// Re-mesuré avec l'instrument du dépôt (`npx vitest run skill-size-ceiling`)
// APRÈS rédaction définitive, jamais estimé par delta.
//
// Rehaussé le 2026-09-25 (SKILL-135, reprise findings) : 110962 → 111145.
// Findings de revue traités sur commit — item 1 de la liste fermée cite aussi
// l'Étape 1.5 (confirmation `wip`), et l'Étape 6.4 gagne l'exception `R = 0`
// (dosage `light`) à l'enchaînement dans le même message. Re-mesuré avec
// `npx vitest run skill-size-ceiling` APRÈS rédaction définitive.
//
// Rehaussé le 2026-09-26 (SKILL-150, § Portée 2 et 6) : 111145 → 112229. La
// gate de l'Étape 5 ne s'arme plus sur un dépôt DIFFÉRENT mais sur un dépôt
// DEVINÉ (D2 de specs/skill-150.md). CE QUI EST ENTRÉ, tout dans
// `commands/sdd-run-ticket.md` :
// (1) § Étape 1 — deux lignes au tableau « Champs lus du JSON », `source` et
//     `ambiguous` (le tableau se dit exhaustif : un champ non inscrit y serait
//     invisible).
// (2) § Étape 1.1 — la confirmation est conditionnée à `ambiguous`, plus au
//     mode ; les résolutions déterministes (`source: harness`, `source: flag`)
//     sont nommées comme n'armant rien ; une puce neuve décrit la collision
//     (id dans la session ET dans `$HOME/.claude`) et son issue, `--repo`.
// (3) § Étape 5 — la ligne de signal `(i) dépôt ambigu`, sur deux lignes, qui
//     nomme les deux racines et `--repo` ; « ce que `oui` autorise » dit que la
//     copie du harnais n'est jamais touchée ; la note « La ligne `Repo` n'est
//     pas cosmétique » nomme le `⚠️ CROSS-REPO` qui n'arme plus rien.
// (4) § Étape 4.5 — le pointeur ne renvoie plus à « la confirmation de
//     l'Étape 5 », que le cross-repo ne rend plus, mais à « le bandeau de
//     l'Étape 5 et le hook `start` de l'Étape 5.5 » : un AJOUT net, plus long
//     que ce qu'il remplace (finding de revue — une première version de ce
//     commentaire le présentait à tort comme une soustraction).
// Re-mesuré avec `npx vitest run skill-size-ceiling` APRÈS rédaction
// définitive, jamais estimé par delta.
//
// Abaissé le 2026-09-26 (SKILL-150, reprise findings) : 112229 → 112217. La
// seule retouche du fichier est l'Étape 1.1 : « Deux issues » → « Trois
// issues », la première puce bornée à « trouvé **seulement** dans
// `$HOME/.claude` (`source: harness`) », et la phrase qui re-nommait
// `source: harness` plus bas condensée en « Cet id » — net négatif. Re-mesuré
// par `mesureFichier` sur le fichier définitif.
//
// Abaissé le 2026-09-27 (SKILL-158, reprise findings) : 112217 → 112033. Le
// § « Étape 6.7 — Intégration » perd la consigne `git show main:<fichier>`
// (remplacée par un renvoi à l'Étape 3 de `/send`) et gagne l'appel `node` de
// `regen-generated.mjs` dans la règle du préfixe `cd "<WORKTREE_IMPL>" && ` —
// net négatif. Sans marge, pour ne pas laisser 184 octets de mou au prochain
// paragraphe qui revient. Re-mesuré par `mesureFichier` sur le fichier définitif.
//
// Rehaussé le 2026-09-28 (SKILL-159, § Portée 1 et 3) : 112033 → 115686. Le
// fichier pesait EXACTEMENT l'ancien plafond : tout ajout le franchissait. CE
// QUI EST ENTRÉ, tout dans `commands/sdd-run-ticket.md` :
// (1) § Étape 6 — le paragraphe borné par `<!-- REFUS-AGENT -->` : le refus
//     de l'outil `Agent` (distinct d'un agent lancé puis en échec, Étape 6.1),
//     le rollback conditionné au statut `todo` de l'Étape 1.5 et son bloc
//     bash (même MAIN, garde, PATHS et `--only` que l'Étape 5.5, `set
//     status=todo` à la place de `hook start`), les trois issues de la ligne
//     `Backlog`, le worktree cité par le refus, le worktree et la branche de
//     l'Étape 5.7 en cross-repo, l'interdit de rejeu, et le gabarit du STOP.
// (2) § Étape 5.5 et § Règles strictes — le rollback `unstart` nommé parmi
//     les écritures permises dans un checkout live (« seules deux » → trois).
// Sans marge. Re-mesuré sur le fichier définitif, jamais estimé par delta.
//
// Rehaussé le 2026-09-28 (SKILL-159, reprise findings) : 115686 → 116441. Le
// bloc du rollback constate l'état des PATHS après le commit (`status
// --porcelain`, `UNSTART NON COMMITE`), et la ligne `Backlog` gagne sa
// quatrième issue — `set` réussi, commit en échec : `todo` écrit, NON commité,
// arbre sale signalé sans réparation. Sans marge, re-mesuré sur le fichier
// définitif.
// Rehaussé le 2026-10-01 (SKILL-164, § Portée 5 et 6) : 116441 → 116745. Le
// fichier pesait EXACTEMENT l'ancien plafond. CE QUI EST ENTRÉ : dans la
// sous-section « Le `<sha_final>` se relève APRÈS le rebase de `/send` » de
// l'Étape 6.7, un paragraphe qui prescrit de refaire le relevé après chaque
// re-rebase de l'Étape 4 de `/send` (seul le dernier vaut) et de n'enchaîner
// l'Étape 6.8 qu'après un fast-forward constaté réussi, dans un appel shell
// séparé. Sans marge. Re-mesuré sur le fichier définitif, jamais estimé par delta.
//
// Rehaussé le 2026-10-02 (SKILL-166, § Portée 4, specs/skill-166.md) :
// 116745 → 116899. Le fichier pesait EXACTEMENT l'ancien plafond. L'Étape 6.1
// suit la localisation par la plage `main..HEAD` : le bloc JSON gagne
// `candidates` ; le paragraphe `--worktree` dit qu'il désambiguïse aussi en
// same-repo ; la puce `found: false` nomme le commit déjà sur `main` et la ref
// (`rangeError`) ; une puce NEUVE, `candidates` plus d'un → rejeu unique de
// `start --worktree`, sinon STOP. Le repli de la puce `rangeCount: 0` en une
// ligne défensive (son motif « résiduel » devenu faux) en a absorbé l'essentiel,
// pas tout. Sans marge, re-mesuré sur le fichier définitif.
//
// Rehaussé le 2026-10-10 (SKILL-168, § Portée 1 et 2, specs/skill-168.md) :
// 116899 → 117618. Le fichier pesait EXACTEMENT l'ancien plafond. CE QUI EST
// ENTRÉ : dans l'Étape 5.5 (`hook start`) et le rollback `unstart`, la
// concaténation `specs/<id>.md` cède la place à une lecture du champ `file` de
// `backlog.json` (une ligne `F=…`, un avertissement si l'id n'y est pas) ; le bloc
// `start` gagne en plus son constat après commit (`START NON COMMITE`). Sans
// marge, re-mesuré sur le fichier définitif.
//
// ABAISSÉ le 2026-10-15 (SKILL-170, § Portée 2 et 7, specs/skill-170.md) :
// 117618 → 108246 (−9372). Le bloc `## Cas d'usage typique` (transcrit
// same-repo, `### Variante cross-repo` et son pointeur) et `## Note sur les
// agents parallèles` (dont la Doctrine de frontière de session) — du texte de
// référence qu'aucun cycle n'exécute — quittent le skill pour
// `docs/sdd-run-ticket.md` ; il gagne la section `## Référence hors du skill`
// (4 lignes). Précédent « ABAISSÉ » : `PLAFOND_STEPS` (SKILL-150). Sans marge,
// pour ne pas laisser de mou au prochain paragraphe qui revient. Re-mesuré par
// `mesureFichier` sur le fichier définitif, jamais estimé par delta.
//
// Rehaussé le 2026-10-15 (SKILL-171, § Portée 2 à 4 et 6, specs/skill-171.md) :
// 108246 → 109484 (+1238). La ligne `steps` de la table « Champs lus du JSON »,
// la phrase de contrôle (anomalie) des pointeurs des Étapes 4.5, 5.7 et 6.4.5, et
// la ligne `Étapes lues` de l'Étape 7 avec sa règle. Sans marge, re-mesuré par
// `npx vitest run skill-size-ceiling` sur le fichier définitif.
//
// ABAISSÉ le 2026-10-15 (SKILL-172, § Portée 4, specs/skill-172.md) :
// 109484 → 106881 (−2603). L'argumentaire des §§ 6.6 et 6.8 (passages M1, M2,
// M4 à M10, M12 à M17 de l'inventaire) quitte le skill pour
// `docs/sdd-run-ticket.md` ; M3 et M11 y restent (repli D4). Sans marge,
// re-mesuré par `npx vitest run skill-size-ceiling` sur le fichier définitif.
//
// Rehaussé le 2026-10-18 (SKILL-177, § Portée, specs/skill-177.md) :
// 106881 → 106985 (+104). Le seul ajout de D4 : à l'Étape 6.7, la mention
// « chaque commande à exit décisif dans son propre appel shell » et son renvoi à
// `commands/send.md`, § Règles strictes (un renvoi, pas une copie de la règle).
// Sans marge, re-mesuré par `npx vitest run skill-size-ceiling` sur le fichier
// définitif.
//
// Rehaussé le 2026-10-18 (SKILL-180, § Portée, specs/skill-180.md) :
// 106985 → 107626 (+641). Le seul ajout de D7 : à l'Étape 7, les deux lignes
// étiquetées `Implémenteur` et `Correcteur` du récap et le paragraphe qui prescrit
// de reprendre verbatim la puce `Run rouge :` de l'implémenteur et, s'il y a eu
// correction, celle du correcteur, avec la variante `⚠️ run rouge non attesté`
// pour une puce absente. Sans marge (106985 laissé par SKILL-177 sur main, valeur
// de départ du § Portée, Ordre du lot), re-mesuré par
// `npx vitest run skill-size-ceiling` sur le fichier définitif.
//
// Rehaussé le 2026-10-19 (SKILL-181, § Portée, specs/skill-181.md) :
// 107626 → 111504 (+3878). CE QUI EST ENTRÉ : (1) le bloc `APPEL:impl-fix`
// demande « la suite complète » (D1) ; (2) la nouvelle Étape 6.6.6, le constat
// de l'orchestrateur avant le rebase (D3) ; (3) à l'Étape 6.7, la sous-section du
// constat après le rebase (D4) et le renvoi qui l'intercale entre les commandes
// de `/send` ; (4) le cas nul de l'Étape 6.6.5 renvoie désormais vers 6.6.6 ;
// (5) corrections de revue : le dosage `none` lit 6.6.6 après 6.6.5, le projet à
// une seule commande de vérification, la ligne de la table de ciblage, le compte
// des préconditions de 6.7. `commands/send.md` ne bouge pas (D5). Sans marge
// (107626 laissé par SKILL-180 sur main, valeur de départ du § Portée, Ordre du
// lot), re-mesuré par `npx vitest run skill-size-ceiling` sur le fichier définitif.
//
// Rehaussé le 2026-10-20 (SKILL-184, § Portée 6, specs/skill-184.md) :
// 111504 → 112544 (+1040). Le fichier pesait EXACTEMENT l'ancien plafond. CE QUI
// EST ENTRÉ : à l'Étape 6.7, le paragraphe « `/send` délégué » — le prédicat
// (`send` dans le `flow.json` du checkout principal, commandes de 6.6.6 en
// scripts npm), le lancement de `send.mjs` (`--reverify`, `--verified-sha`,
// `run_in_background`), `<sha_final>` lu sur la ligne `SHA_FINAL`, la conduite
// par code. Décision de portée, pas une convention. Sans marge, re-mesuré par
// `npx vitest run skill-size-ceiling` sur le fichier définitif.
//
// Re-rehaussé le 2026-10-20 (SKILL-184, corrections de la gate) : 112544 →
// 112849 (+305). CE QUI EST ENTRÉ : à l'Étape 6.7, « chemin actuel » précisé —
// les commandes de `send.md` à partir de son Étape 0, jamais sa section de
// délégation, qui lancerait le script sans `--reverify` (finding 1) ; « Attends
// sa notification », que le filet du registre attrape (finding 3) ; dans la
// liste fermée des fins de tour, l'item 3 admet la commande lancée en arrière-
// plan et nomme l'Étape 6.7 (finding 3). Sans marge, re-mesuré par
// `npx vitest run skill-size-ceiling` sur le fichier définitif.
//
// Rehaussé le 2026-10-20 (SKILL-185, § Portée 3, specs/skill-185.md) :
// 112849 → 114703 (+1854). 112849 lu dans ce fichier, laissé par SKILL-184.
// CE QUI EST ENTRÉ : à l'Étape 6.6.6, le paragraphe « Vérification déclarée » —
// `<checkout_principal>` résolu, le lancement de `verify.mjs` (`--config-root`, `--cwd`,
// `run_in_background`) quelle que soit la ligne du correcteur, la conduite par
// code et la comparaison `VERIFIED` = HEAD ; à l'Étape 6.7, le prédicat de
// SKILL-184 remplacé quand `verify` existe (`--reverify` = `verify`,
// `--verified-sha` = `VERIFIED`) et, hors délégation, le rejeu après rebase par
// `verify.mjs`. Décision de portée, pas une convention. Sans marge, re-mesuré
// sur le fichier définitif (même normalisation LF que `mesureFichier`).
//
// Puis 114703 → 114812 (+109), même ticket, finding 2 de sa gate : le rejeu
// après rebase par `verify.mjs` prescrit son mode de lancement (propre appel
// shell, `run_in_background: true`) et l'attente de sa notification, comme en
// 6.6.6. Mesuré par `npx vitest run skill-size-ceiling` sur le fichier définitif.
//
// Rehaussé le 2026-10-20 (SKILL-191, § Portée 4, specs/skill-191.md) :
// 114812 → 115408 (+596). 114812 lu dans ce fichier, laissé par SKILL-185.
// CE QUI EST ENTRÉ : à l'Étape 6.2, le second détour du dosage `none` (si
// `flow.json` du checkout principal existe → Étape 6.6.6) ; à l'Étape 6.6.6, la
// nuance « en dosage `none`, le code `10` mène directement à l'Étape 6.7 ».
// Décision de portée, pas une convention. Mesuré par `wc -c` sur le fichier
// définitif, sans marge.
// Puis 115408 → 115667 (+259), même ticket, findings 1 à 3 de sa gate : la
// réserve « avec escalade » du code `10` en 6.6.6, le « Sinon » réécrit, le
// détour borné nommé. Mesuré par `wc -c` sur le fichier définitif.
//
// Rehaussé le 2026-10-24 (SKILL-162, § Portée 5, specs/skill-162.md) :
// 115667 → 118632 (+2965). 115667 lu dans ce fichier, laissé par SKILL-191.
// CE QUI EST ENTRÉ : dans l'extrait `REFUS-AGENT` de l'Étape 6, le régime de
// rejeu d'un refus transitoire (D1 à D3, D5, D6 : quatre motifs littéraux,
// pause de 60 s en arrière-plan, deux rejeux au plus, trois issues, interdit de
// rejeu conservé pour tout autre refus et le cross-repo), le STOP qui dit
// `Tentatives : <n>/3` et renvoie les résidus à `/cloture` ; et à la liste
// fermée des fins de tour, la pause avant un rejeu. Décision de portée, pas une
// convention. Mesuré par `node -e` (octets LF) sur le fichier définitif, sans
// marge.
//
// Rehaussé le 2026-11-15 (SKILL-230, § Portée 3, specs/skill-230.md, qui
// l'autorise) : 118632 → 120569 (+1937). 118632 lu dans ce fichier ; le
// fichier en pesait 118621 au départ. CE QUI EST ENTRÉ : à l'Étape 5.5, le
// `prendre` du verrou de `main` (`verrou-cli.mjs`, en arrière-plan, `<jeton>`
// déclaré, sortie non nulle → STOP) et le `relacher` en dernière ligne du bloc
// du commit `start` ; dans l'extrait `REFUS-AGENT`, le même geste autour du
// rollback `unstart`, son issue « verrou non obtenu » dans la ligne `Backlog`
// et le gabarit du STOP ; à l'item 3 des fins de tour, le `prendre` des Étapes
// 5.5 et 6. Les motifs sont dans `docs/sdd-run-ticket.md`. Décision de portée,
// pas une convention. Mesuré par `npx vitest run skill-size-ceiling` sur le
// fichier définitif, sans marge.
//
// INCHANGÉ le 2026-11-19 (SKILL-236, § Portée 4, specs/skill-236.md : « Taille ≤
// `PLAFOND_SKILL`, sans rehausse ») : 114851 → 113896 octets, sous le plafond.
// CE QUI EST SORTI de ce qu'énumère l'entrée SKILL-150 du 2026-09-26 : (1) la
// ligne `ambiguous` du tableau « Champs lus du JSON » (le champ a quitté le
// JSON) ; (2) à l'Étape 1.1, la confirmation conditionnée à `ambiguous` — un id
// ambigu fait échouer `resolve`, relayé comme un introuvable ; (3) à l'Étape 5,
// la gate et sa ligne de signal `(i) dépôt ambigu`, et à la liste fermée des
// fins de tour, son item (cinq → quatre). Le plafond n'est pas abaissé : la
// spec ne le demande pas. Mesuré en octets LF sur le fichier définitif.
//
// ABAISSÉ le 2026-11-20 (SKILL-238, § Portée 6, D7, specs/skill-238.md) :
// 120569 → 104037 (−16532 sur le plafond ; le fichier pesait 113896 octets au
// départ, soit −9859 sur le poids). Du contenu quitte RÉELLEMENT le skill —
// seul motif de baisse admis ici : (1) § Étape 6, l'extrait `REFUS-AGENT`
// (rejeu borné d'un refus transitoire, rollback `unstart`, gabarit du STOP),
// déplacé tel quel vers `steps/refus-agent.md` ; (2) § Règles strictes, le
// bullet de l'exception au `--only` pour le dé-suivi (séquence prescrite et
// deux fenêtres résiduelles), déplacé vers `steps/desuivi-checkout-live.md`.
// Le tronc garde un POINTEUR par bloc (le signal ou le geste, l'ordre de lire
// avant tout geste, l'arrêt si le fichier est illisible, le chemin résolu par
// `homedir()`) et la parenthèse retouchée de « Si une étape échoue » : leur
// poids est compté dans la valeur, pas supposé. Mesuré en octets LF par
// `npx vitest run skill-size-ceiling` sur le fichier définitif, sans marge,
// jamais estimé par delta.
//
// Rehaussé le 2026-11-20 (SKILL-250, § Portée 4, specs/skill-250.md, qui
// l'autorise) : 104037 → 104066 (+29, marge nulle avant). CE QUI EST ENTRÉ : le
// rang 3 de `deep` est lancé sans lentille — la ligne `deep` de la table de
// l'Étape 2, la puce `deep` de l'Étape 6.3 et la définition de
// `<AXE_PRIORITAIRE>` (valeur `aucune`) gagnent leur mention. Mesuré par
// `npx vitest run skill-size-ceiling` sur le fichier définitif, sans marge.
//
// Rehaussé le 2026-11-20 (SKILL-251, § Portée 7, specs/skill-251.md, qui
// l'autorise) : 104066 → 104776 (+710, marge nulle avant). CE QUI EST ENTRÉ : à
// l'Étape 6.6, la colonne `Axe` du registre (en-tête, séparateur, lignes
// d'exemple) et la puce de sa recopie (ligne `**Axe**` absente ou multiple →
// `—` / `axis: null`, ⛔ jamais un axe choisi) ; à l'Étape 6.8, la clé `axis`
// de l'exemple et de la description du fichier de findings, le drapeau
// `--lenses "<lentilles>"` de la commande et sa substitution, et « quatre » →
// « cinq » derniers flags en dosage `none`. Re-mesuré par `npx vitest run
// skill-size-ceiling` sur le fichier définitif, sans marge.
//
// Rehaussé le 2026-12-05 (SKILL-278, § Portée 7, specs/skill-278.md, qui
// l'autorise sans escalade) : 104776 → 105286 (+510, marge nulle avant). CE QUI
// EST ENTRÉ : le mode « suite unique » (`verifyCible`) — à l'Étape 6.6.6, la
// phrase qui dit `VERIFIED` ciblé et la suite complète laissée à `send.mjs` ; à
// l'Étape 6.7, la phrase qui en fait la SEULE suite complète du ticket, jouée
// même quand le rebase ne change pas HEAD ; dans le bloc `APPEL:impl-fix`, le
// renvoi du correcteur à la vérification ciblée de son mode d'emploi. Mesuré
// par `npx vitest run skill-size-ceiling` sur le fichier définitif, sans marge.
// Puis 105286 → 105562 (+276), même ticket, findings 1 et 4 de sa gate : à
// l'Étape 6.6.6, `<checkout_principal>` devient l'entrée `branch
// refs/heads/main` (critère de `mainWorktree`, D0) au lieu de la première
// entrée, en 6.6.6 et dans son rappel de l'Étape 6.2 ; l'ouverture de 6.6.6
// gagne la réserve du mode suite unique (« tu ne joues jamais toi-même la suite
// complète »). Mesuré par `npx vitest run skill-size-ceiling` sur le fichier
// définitif, sans marge.
const PLAFOND_SKILL = 105562;

// Somme des octets (LF) de TOUS les prompts/*.md, listés par lecture du dossier.
// Re-mesuré le 2026-08-22 (SKILL-45) : `prompts/reviewer.md` § Dépôt du
// rapport gagne l'outil (`Write`, déjà présent), sa RAISON (un rapport cite du
// code que le shell substituerait) et la forme shell sûre (heredoc quoté),
// contre l'interdiction explicite de la forme dangereuse. Avant SKILL-45 :
// 44114 (SKILL-26, seconde passe).
//
// Re-mesuré le 2026-08-25 (SKILL-72, finding 1 de la gate) : `prompts/impl-same.md`
// et `prompts/impl-cross.md`, § Discipline SDD point 1, gagnent chacun le même
// paragraphe — la politique « chemin cité par une AUTRE spec livrée, renommé
// depuis » (§ Vérification « zéro occurrence » ne s'applique pas aux citations
// d'une spec livrée). Posée là, plutôt que dans `commands/mature-epic.md` (son
// premier emplacement, insuffisant : aucun chemin de lecture ne mène de
// « j'implémente un ticket de renommage » à ce fichier — les tickets nés hors
// `/mature-epic`, la majorité du dépôt, ne l'auraient jamais rencontrée) — ces
// deux fichiers sont lus par TOUT implémenteur, quelle que soit l'origine de
// son ticket. Avant SKILL-72 : 44505.
//
// Re-mesuré le 2026-08-28 (SKILL-89) : même paragraphe, § Discipline SDD
// point 1, durci — le renvoi n'exempte plus qu'à condition qu'un bandeau
// nommant le chemin existe RÉELLEMENT ailleurs dans le même fichier (SKILL-79
// ouvrait un trou que la seule présence du mot « bandeau » laissait ouvert,
// mesuré specs/skill-89.md § Symptôme). Avant SKILL-89 : 45827.
//
// Re-mesuré le 2026-08-28 (SKILL-89, gate de revue, findings 2/3) : la
// formulation ci-dessus est reprise pour ne plus laisser croire que le
// renvoi doit DÉSIGNER correctement la section-cible (variante (b), écartée
// par la mesure — cf. `__tests__/helpers/legacy-path-policy.js`). Avant
// cette reprise : 46071.
//
// Re-mesuré le 2026-08-28 (SKILL-90) : `prompts/impl-same.md` et
// `prompts/impl-cross.md`, § « Si tu te trouves bloqué », gagnent chacun la
// case manquante « spec contradictoire » (distincte de « ambiguë ») ; et
// § « Rapport final attendu », la section optionnelle de déclaration
// « Escalade de spec (première passe) » (D1). Avant SKILL-90 : 46155.
//
// Re-mesuré le 2026-08-28 (SKILL-84) : les QUATRE `prompts/*.md` gagnent
// chacun, mot pour mot, le même bullet « appel d'outil refusé par le
// harnais → arrête-toi, jamais de rejeu par un autre outil » (D1/D2) —
// `prompts/impl-same.md` et `prompts/impl-cross.md` sous « Si tu te trouves
// bloqué », `prompts/reviewer.md` et `prompts/aggregator.md` sous
// « ⛔ Interdictions absolues ». Franchissement voulu (D8) : quatre blocs
// neufs, pas de la prose recopiée. Avant SKILL-84 : 47871.
//
// Re-mesuré le 2026-08-28 (SKILL-84, gate de revue — findings 1/2/3/4/5) : le
// bullet gagne (a) la moitié « renoncer à cet effet et poursuivre » que D2
// autorisait mais que le premier jet laissait implicite, (b) l'override de
// format de sortie pour les rôles dont le format est FERMÉ (relecteur,
// agrégateur), et (c) une exception nommée pour un chemin qui pointe hors du
// périmètre autorisé (déjà classé « erreur » ailleurs dans `impl-same.md`) et
// pour « fichier non lu », le cinquième exemple d'erreur de D2 que le premier
// jet avait laissé tomber ; `prompts/reviewer.md` gagne en plus, au
// § Dépôt du rapport, la clause qui borne son repli shell existant aux
// ÉCHECS techniques, jamais à un `Write` REFUSÉ par le harnais (finding 2 —
// ce repli-là contredisait sans elle le nouveau bullet, 95 lignes plus haut,
// pour le seul cas où l'écriture elle-même est refusée). Avant cette
// reprise : 50187.
//
// Re-mesuré le 2026-09-04 (SKILL-104, D3) : les TROIS modes d'emploi de
// sous-agent — `prompts/impl-same.md`, `prompts/impl-cross.md`,
// `prompts/reviewer.md` — gagnent chacun la même PROJECTION de la règle de
// portée conventionnelle (le bloc entre `<!-- PROJECTION:portee-conventionnelle
// -->` et son marqueur de fermeture), plus la prose propre à chaque porteur qui
// l'attribue à son domicile canonique et la borne (désambiguïsation des deux
// « bandeaux » côté implémenteur, rattachement à l'axe 1 côté relecteur).
// ⚠️ Ce plafond couvre les trois d'un seul tenant : c'est UNE somme, donc UN
// rehaussement, pas trois. Franchissement voulu (D8) : la projection n'est PAS
// de la prose recopiée par confort — c'est le dispositif retenu par D1 contre
// le renvoi, parce que les listes de lecture des trois audiences sont FERMÉES
// et n'incluent pas `rules/maturation.md` ; son identité au texte canonique est
// tenue par `__tests__/portee-conventionnelle-coherence.test.js` (cas 5).
// Avant SKILL-104 : 51984, que le dossier atteignait EXACTEMENT.
//
// Re-mesuré le 2026-09-04 (SKILL-104, gate de revue — findings 3, 5 et 10) : le
// bloc projeté gagne, dans les trois porteurs à la fois, (a) les DEUX exclusions
// de condition 1 du tableau de D2 que le premier jet avait laissées de côté, et
// (b) la clause qui rattache la convention au **dépôt où le ticket est livré** —
// sans elle, un agent cross-repo lisait « `commands/mature.md` § Étape 5 » comme
// un absolu, alors que ce fichier n'existe pas dans son worktree. La prose propre
// à chaque porteur gagne en plus la qualification du dépôt de
// `rules/maturation.md` (`claude-config`, pas le worktree) — le relecteur ne
// l'avait pas, alors qu'il est spawné en cross-repo au même titre.
// Avant cette reprise : 57367.
//
// Rehaussé le 2026-09-04 (SKILL-105, D2a + D2c) : les TROIS porteurs de la
// projection gagnent, mot pour mot, la précision « ne s'escalade pas **au titre
// de la portée** » (D2a) — trois mots, l'identité au canonique restant tenue par
// `portee-conventionnelle-coherence.test.js` (cas 5) ; et les DEUX
// `prompts/impl-*.md` gagnent en plus, HORS du bloc, la conduite en reprise
// (un finding levé malgré tout sur un tel geste a une case : la ligne E1 de
// leur table de tri) et le passage de « Deux « bandeaux » cohabitent » à
// **trois** — le bandeau d'amendement étant, avec D3, une troisième famille de
// régime de portée différent. ⛔ `prompts/reviewer.md` ne reçoit que la
// substitution du bloc : la conduite en reprise ne s'adresse pas à lui.
// Franchissement voulu (D8) : sans la conduite en reprise, l'implémenteur
// applique sa table « trois exceptions fermées » et retombe sur « TOUT finding
// est corrigé » — le défaut que D2b ferme côté orchestrateur ; et sans le
// passage à trois, ce ticket livrerait le défaut exact de
// `SKILL-104 · E1 (finding 8)`. Re-mesuré avec l'instrument du dépôt APRÈS
// rédaction. Avant SKILL-105 : 58920, que le dossier atteignait EXACTEMENT.
//
// Rehaussé le 2026-09-05 (SKILL-111) : les DEUX `prompts/impl-*.md` gagnent, au
// § « Si tu es repris avec des findings », le préambule à deux régimes (« repris
// en contexte » / « relancé à neuf ») et ses quatre faits qu'un correcteur neuf
// n'a AUCUN moyen de déduire — implémentation déjà commitée, worktree déjà
// monté, pas de rebase, motifs des choix conservatifs à relire par `git log` —
// plus, chacun, l'adaptation de SON Étape 0 (la sonde `.agent_worktree_probe_`
// neutralisée côté « même repo », l'absence de ligne **Branche** côté
// cross-repo) et la rubrique **Arbitrages délibérés** du § Rapport final.
// ⛔ Aucun TROISIÈME fichier n'est créé (specs/skill-111.md § Hors-scope) : un
// `prompts/impl-fix.md` aurait ajouté un accusé de lecture, une entrée de
// registre de test et de la masse à un dossier déjà à marge nulle, pour une
// conduite à 90 % commune aux deux existants. Franchissement voulu (D8) : sans
// ces faits, un correcteur neuf REFAIT l'implémentation ou monte un second
// worktree — le régime devient nominal dans ce ticket, il ne peut plus rester
// non écrit. Re-mesuré avec l'instrument du dépôt APRÈS rédaction définitive,
// jamais estimé par delta. Avant SKILL-111 : 60435, que le dossier atteignait
// EXACTEMENT.
// Re-mesuré le 2026-09-05 (SKILL-111, gate de revue — findings 1, 4, 5, 6) :
// le préambule passe de quatre faits à CINQ et est désormais DÉLIMITÉ par
// `<!-- COMMUN:regimes-de-reprise -->`, parce que ses deux copies étaient
// byte-identiques sans qu'aucun test ne le vérifie (seule leur PRÉSENCE
// l'était, fichier par fichier — une reformulation dans un seul des deux
// restait verte). Le fait 3 ferme désormais l'**amend** en plus du rebase : le
// point 2 du tri, quinze lignes plus bas, prescrivait « amende ton commit »,
// qui périme exactement le SHA que le fait 3 dit de préserver. Le fait 5
// énumère les lignes du prompt de REPRISE — le § « Substitutions » de chaque
// fichier décrit l'appel initial, et ne déclarait donc ni **Worktree** (côté
// « même repo ») ni **Arbitrages délibérés de la première passe** (des deux
// côtés). Et `impl-same.md` seul gagne le régime de chemins ABSOLUS : sans
// `isolation`, son § « Outils de fichiers » (« travaille en chemins RELATIFS »,
// « si un outil refuse un chemin absolu → repasse en relatif ») faisait écrire
// le correcteur dans le répertoire de la session orchestratrice — le checkout
// LIVE. Franchissement voulu (D8) : quatre défauts introduits par le premier
// jet de ce ticket, pas de la prose recopiée. Avant ce correctif : 64955
// (SKILL-111, premier jet).
//
// Rehaussé le 2026-09-11 (SKILL-119) : `prompts/impl-same.md` SEUL gagne, au
// régime « relancé à neuf », le remplacement du ⛔ « aucun sandbox ne borne… »
// par le prédicat RÉEL du harnais et son geste de sortie. La clause remplacée
// était FAUSSE depuis un durcissement du harnais (specs/skill-119.md § Cause
// racine) : une écriture visant un chemin sous le répertoire du checkout de
// base et hors du worktree de la session est refusée — c'est-à-dire exactement
// le chemin absolu que la clause prescrivait. Le texte neuf porte le prédicat,
// le geste (`EnterWorktree({path: <ta ligne Worktree>})` avant la première
// écriture, confirmé par `git rev-parse --show-toplevel`), le fait que le
// ré-ancrage DÉPLACE le droit d'écriture (et que `Read` traverse sans lui), et
// le maintien de la consigne des chemins ABSOLUS — qui ferme un AUTRE mode de
// défaillance, celui du chemin relatif. ⛔ `prompts/impl-cross.md` ne reçoit
// RIEN : sa clause jumelle (« aucun sandbox ne te protège ici ») reste vraie
// dans son mode, la cible y étant un autre dépôt hors de l'arborescence de la
// session (specs/skill-119.md § Hors-scope). Franchissement voulu (D8) : c'est
// une clause fausse remplacée, pas de la prose ajoutée par confort — sans elle,
// TOUT cycle `same-repo` dont la revue remonte un finding s'arrête au refus de
// la première écriture du correcteur. Re-mesuré avec l'instrument du dépôt
// APRÈS rédaction définitive, jamais estimé par delta. Avant SKILL-119 : 67863.
//
// Rehaussé à nouveau le 2026-09-11 (SKILL-119, gate de revue) : le premier jet
// nommait le verbe sans rendre le geste jouable. Trois ajouts, tous dans le même
// ⛔ de `prompts/impl-same.md`, tous dans le régime « relancé à neuf ».
// (1) Le PRÉCHARGEMENT du schéma : `EnterWorktree` arrive différé, l'appel
//     direct rend `InputValidationError`, et le § « Si tu te trouves bloqué » ne
//     range pas ce cas — le correcteur s'arrêtait sans corriger, soit le
//     symptôme même que le ticket referme. Le texte neuf donne le `ToolSearch`,
//     classe cet échec en erreur d'appel (corriger et rejouer), et borne le seul
//     vrai blocage (verbe absent de la liste).
// (2) La LEVÉE NOMMÉE de « N'« entre » pas dans un autre worktree. » : cette
//     phrase du § « Outils de fichiers » interdisait littéralement, 120 lignes
//     plus haut, le geste prescrit ici. Le premier jet ne levait que la phrase
//     voisine du même bullet.
// (3) Le RETRAIT de « Second garde, indépendant du premier » et de « jamais sur
//     ton worktree » : le schéma de l'outil annonce déplacer le « working
//     directory », donc l'indépendance affirmée n'était pas constatée — une
//     affirmation sur le harnais dans le document réparé POUR cause
//     d'affirmation fausse sur le harnais. La consigne opératoire (chemins
//     absolus) est réobtenue sans elle, en disant ce qui n'a pas été constaté.
// Franchissement voulu (D8) : trois findings de gate, pas de la prose de
// confort. Re-mesuré avec l'instrument APRÈS rédaction définitive, jamais estimé
// par delta. Avant cette passe : 69222.
//
// Rehaussé le 2026-09-11 (SKILL-120) : un CINQUIÈME mode d'emploi,
// `prompts/escalade.md`, celui du sous-agent à qui l'Étape 6.6.5 délègue
// l'écriture de l'escalade en mode `same-repo`. ⛔ Ce n'est PAS le déménagement
// que ce plafond existe pour attraper : rien n'a quitté le skill (son § 6.6.5
// GROSSIT dans le même commit, cf. PLAFOND_SKILL ci-dessus), c'est un rôle qui
// n'existait pas. Un mode d'emploi est le seul endroit où la conduite d'un
// sous-agent peut vivre : le prompt d'appel ne porte que des variables (forme
// C, specs/skill-25.md), et ce rôle-là fait le geste le plus dangereux du
// cycle — ré-ancrage par `EnterWorktree`, append VERBATIM dans une spec,
// commit. Re-mesuré avec l'instrument du dépôt (`npx vitest run
// skill-size-ceiling`) APRÈS rédaction définitive, jamais estimé par delta.
// Avant SKILL-120 : 70934, que le dossier atteignait EXACTEMENT (marge nulle,
// doctrine SKILL-91/93).
//
// Rehaussé le 2026-09-11 (SKILL-120, finding 5 de la gate) :
// `prompts/escalade.md` était écrit AU SINGULIER — « le texte à recopier », «
// Entrée appendée : <le titre ### recopié> » — alors qu'un même cycle peut
// escalader plusieurs findings dans UN commit (tag `E1/E3`, suffixes de titre
// `E1-a` / `E1.b` / `E1 (finding 2)`). Un sous-agent qui lit « l'entrée »
// recopie la première et perd les suivantes, et son rendu ne permet à personne
// de s'en apercevoir : la vérification de l'orchestrateur (`git log -1`) voit
// un commit, jamais un compte d'entrées. Le texte neuf le met au pluriel,
// prescrit de COMPTER les titres `###` avant d'écrire, et rend un titre par
// ligne. Franchissement voulu (D8) : sans lui, le canal perd silencieusement
// une escalade sur deux — la panne que ce dispositif existe pour fermer.
// Re-mesuré avec l'instrument du dépôt (`npx vitest run skill-size-ceiling`)
// APRÈS rédaction définitive, jamais estimé par delta. Avant cette passe :
// 79131.
//
// Rehaussé le 2026-09-13 (SKILL-123) : 80039 → 83925. CE QUI EST ENTRÉ, dans
// QUATRE des cinq modes d'emploi — `prompts/escalade.md` est le seul intact
// (constat : `git show --stat 94de117`) — et ⛔ ce n'est PAS le déménagement que
// ce plafond existe pour attraper : rien n'a quitté le skill, qui GROSSIT dans
// le même commit (cf. PLAFOND_SKILL ci-dessus).
// ⚠️ TROIS postes ci-dessous, QUATRE fichiers : le poste (3) en couvre deux, et
// c'est le sens de son « coût DOUBLE par construction ». Ne pas lire le nombre
// de postes comme un nombre de fichiers — celui qui re-mesurera ce plafond
// chercherait un fichier de moins et attribuerait à sa propre passe les octets
// entrés par `impl-cross.md`.
// (1) `prompts/reviewer.md` — le champ **Sévérité** dans le gabarit du finding :
//     la ligne elle-même, la définition des deux valeurs ANCRÉE SUR LA
//     CONSÉQUENCE du scénario (et non sur l'effort de correction, qui serait le
//     rabattement à éviter), et le ⛔ disant qu'elle n'autorise RIEN au
//     correcteur. Sans ce dernier, le champ neuf devient la porte dérobée du
//     rejet silencieux que tout le dispositif refuse.
// (2) `prompts/aggregator.md` — `Sévérité` aux QUATRE énumérations de champs (y
//     compris l'Étape 1, celle qui décrit ce qu'il LIT et qu'on oublie), plus la
//     règle de la divergence : recopiée verbatim de l'occurrence retenue, jamais
//     arbitrée, son ⛔ « Ne juge pas le fond » restant sans exception.
// (3) `prompts/impl-same.md` ET `prompts/impl-cross.md` — la QUATRIÈME ligne de
//     la table de tri (`écarté`), le motif de son libellé hors série `E`, le ⛔
//     « Aucun rejet silencieux » réécrit à trois issues, et le ⛔ qui ferme la
//     case au « juste, mais pas grave ». Le coût est DOUBLE par construction :
//     ces deux fichiers portent le même bloc, désormais verrouillé identique par
//     les marqueurs `COMMUN:tri-findings` — l'alternative (un domicile canonique
//     et une projection) n'existe pas ici, les deux copies étant à égalité.
// Re-mesuré avec l'instrument du dépôt (`npx vitest run skill-size-ceiling`)
// APRÈS rédaction définitive, jamais estimé par delta.
//
// Re-mesuré le 2026-09-13 (SKILL-123, finding 7 de la gate) : 83925 → 84623.
// UN seul poste, et il entre dans DEUX fichiers (`prompts/impl-same.md` ET
// `prompts/impl-cross.md`, même coût double que le poste (3) ci-dessus) : le ⚠️
// qui donne sa case au finding levé sur un geste de PORTÉE CONVENTIONNELLE
// ferme désormais aussi `écarté`, avec son motif (le geste n'est pas FAUX, il
// est hors critère *de portée* — une décision de *quoi*, donc une escalade).
// Son ⛔ n'énumérait que `corrigé` et le classement sans suite : il n'avait pas
// été amendé pour la quatrième case. La clause existait bien — mais dans le
// SKILL, que le correcteur ne lit jamais, et où l'orchestrateur s'interdit de
// juger si un finding est faux : inerte là, absente ici.
// Re-mesuré avec l'instrument du dépôt (`npx vitest run skill-size-ceiling`)
// APRÈS rédaction définitive, jamais estimé par delta.
//
// Re-mesuré le 2026-09-27 (SKILL-158, D5, reprise findings incluse) : 84623 →
// 85003. UN seul poste, dans `prompts/impl-same.md` seul : l'appel de l'outil
// `regen-generated.mjs` à son Étape 0.1, AVANT la consigne « garder l'état de
// `main` », et — finding 1 de la revue — la relance de l'outil une fois les
// fichiers bloquants d'un conflit mixte résolus (sans elle, `backlog.json`
// retombait dans « l'état de `main` »). Sans lui,
// l'implémenteur qui rebase son propre worktree résout un conflit sur
// `backlog.json` en reprenant la version de main — il efface les mutations de
// frontmatter de sa branche, exactement le défaut que SKILL-158 retire de
// l'Étape 6.7 de `commands/sdd-run-ticket.md`. Rien n'a quitté le skill pour
// venir ici (il RÉTRÉCIT dans le même commit) : ce n'est pas le déménagement que
// ce plafond attrape. Décision de maturation (specs/skill-158.md, D5).
// Re-mesuré avec l'instrument du dépôt (`npx vitest run skill-size-ceiling`)
// APRÈS rédaction définitive, jamais estimé par delta.
//
// Rehaussé le 2026-09-28 (SKILL-160, D1/D2/D3) : 85003 → 88251. La 1ʳᵉ puce de
// « Garde-fous génériques », dans `prompts/impl-same.md` ET `prompts/impl-cross.md`
// (texte identique, D3), gagne l'exception fermée à cinq conditions cumulatives
// qui permet une mesure de labo en lecture seule (Chromium Playwright contre une
// URL publique) sans latitude de l'implémenteur sur la cible ni la charge (D1),
// et le paragraphe D2 qui exclut tout prérequis réseau (installation d'un
// navigateur) de l'exception et prescrit sa déclaration au rapport final quand la
// mesure n'est pas exécutable. `prompts/reviewer.md` ne bouge pas (D4). Marge
// nulle avant ce ticket (85003 pour un plafond de 85003, constaté à la
// maturation) : le franchissement n'était pas conditionnel. Re-mesuré avec
// l'instrument du dépôt (`node -e "…Buffer.byteLength…"`, § Portée point 2 de
// specs/skill-160.md) APRÈS rédaction définitive, jamais estimé par delta.
//
// Rehaussé le 2026-10-18 (SKILL-180, § Portée, specs/skill-180.md) : 88251 →
// 91918 (+3667). CE QUI EST ENTRÉ, tout dans `prompts/` : (1) l'étape 2 de
// « Discipline SDD » de `impl-same.md` ET `impl-cross.md` prescrit de constater
// le rouge des tests neufs avant le code (D2) et d'en lister les gardes vertes
// à part (D3) ; (2) leur § « Rapport final attendu » gagne la puce `Run rouge :`
// à deux formes (D4) ; (3) leur bloc `COMMUN:tri-findings` gagne « vois-le rouge »
// au point 2 et la puce du correcteur sous la table de dispositions (D5) — texte
// identique des deux côtés, donc un coût DOUBLE ; (4) `reviewer.md`, axe 1, gagne
// le critère du test vrai par construction (D6). Marge nulle avant ce ticket
// (88251 pour un plafond de 88251, constaté à la maturation). Re-mesuré avec
// l'instrument du dépôt (`npx vitest run skill-size-ceiling`) APRÈS rédaction
// définitive, jamais estimé par delta.
//
// Rehaussé le 2026-10-19 (SKILL-181, § Portée, specs/skill-181.md) : 91918 →
// 92942 (+1024). CE QUI EST ENTRÉ, tout dans `prompts/` : le bloc
// `COMMUN:tri-findings` de `impl-same.md` ET `impl-cross.md` (texte identique,
// donc un coût DOUBLE) prescrit au point 2 de relancer TOUTES les commandes de
// vérification après le dernier commit ou amend (D1) et gagne, sous la table de
// dispositions, la ligne `Suite complète :` (D2). Marge nulle avant ce ticket
// (91918 pour un plafond de 91918, valeur laissée par SKILL-180). Re-mesuré avec
// l'instrument du dépôt (`npx vitest run skill-size-ceiling`) APRÈS rédaction
// définitive, jamais estimé par delta.
//
// Rehaussé le 2026-11-20 (SKILL-250, § Portée 4, specs/skill-250.md, qui
// l'autorise) : 92942 → 93113 (+171, 13 octets de marge avant). CE QUI EST
// ENTRÉ : `prompts/reviewer.md`, § Substitutions et paragraphe **Lentille
// prioritaire**, nomment la valeur `aucune` (le rang 3 de `deep`) et la
// disent équivalente à l'absence de ligne de `light`. Mesuré par
// `npx vitest run skill-size-ceiling` sur le fichier définitif, sans marge.
//
// Rehaussé le 2026-12-05 (SKILL-278, § Portée 7, specs/skill-278.md, qui
// l'autorise sans escalade) : 93113 → 94437 (+1324, marge nulle avant). CE QUI
// EST ENTRÉ, tout dans `impl-same.md` ET `impl-cross.md` (texte identique, donc
// un coût DOUBLE) : l'étape 4 de « Discipline SDD » gagne le mode « suite
// unique » (`verifyCible` lu dans le `flow.json` du checkout principal, les
// scripts de `verify` joués nus sauf `verifyCible`, ciblé `--changed` sur le
// merge-base) ; le bloc `COMMUN:tri-findings` gagne la variante `Vérification
// ciblée :` de la ligne `Suite complète :`. Mesuré par `npx vitest run
// skill-size-ceiling` sur le fichier définitif, sans marge.
// Puis 94437 → 94832 (+395), même ticket, finding 2 de sa gate : l'étape 4 des
// deux modes d'emploi dit comment lire le `flow.json` du checkout principal
// (lecture seule, chemin absolu, jamais l'homonyme du worktree) ; la liste
// fermée des lectures par chemin absolu d'`impl-same.md` passe de deux à trois
// exceptions, la troisième étant ce fichier. Mesuré par `npx vitest run
// skill-size-ceiling` sur le fichier définitif, sans marge.
const PLAFOND_PROMPTS = 94832;

// Somme des octets (LF) de TOUS les steps/*.md, listés par lecture du dossier —
// même forme que PLAFOND_PROMPTS ci-dessus, et pour la même raison : un
// quatrième fichier déposé demain entrerait sinon hors plafond, en silence.
// Mesuré le 2026-08-24 (SKILL-54), au commit qui crée le dossier ; re-mesuré le
// même jour, à la gate de revue du même ticket, de 7356 à 8968 : chaque fichier
// a gagné le paragraphe « Substitutions » qui déclare les placeholders qu'il
// UTILISE (`<racine_cible>` ; `<CHEMIN_RAPPORT>` et `<FINDINGS_BRUTS>`) et dont
// la seule déclaration était restée dans le skill, plus l'avertissement qui
// sépare « lire l'Étape 5.7 » de « l'exécuter ». C'est le prix de l'autonomie
// qu'exige le § Tests de la spec — un fichier chargé à la demande est lu SEUL.
//
// ⛔ Ce plafond naît AVEC le dossier, délibérément : sans lui, `steps/` devient
// le déversoir que `prompts/` a failli être, et la compression du skill se
// retourne en déménagement au commit suivant (specs/skill-54.md, D2). Le lecteur
// de `steps/` est l'orchestrateur — écrire ici de la prose qu'il lira de toute
// façon à chaque cycle ne fait que déplacer le coût d'un fichier à l'autre.
//
// Rehaussé le 2026-09-04 (SKILL-106) : `cross-repo.md` gagne, en Étape 4.5, la
// troisième puce de garde-fou (`guards.branchFree`, message + oracle
// `for-each-ref` + remède `branch -D` nommé sans être joué) et, en Étape 5.7,
// la généralisation d'un mot (« chemin occupé » → « chemin ou branche déjà
// pris »). Re-mesuré avec `mesure()` APRÈS rédaction définitive, jamais estimé
// par delta : avant SKILL-106 : 8964 ; après : 9907.
//
// Re-mesuré le 2026-09-04 (SKILL-106, gate de reprise — finding 1) : l'oracle
// de l'Étape 4.5 est passé de `branch --list 'claude/*'` (muet sur le conflit
// D/F — une branche NUE ne matche pas ce glob) à `for-each-ref`, qui montre
// les deux causes ; le remède cible désormais la référence EXACTE listée par
// l'oracle, pas `<branche_cible>` en dur (faux sur le conflit D/F, mesuré :
// `branch -D claude/foo-01` sort en 1 quand la référence en conflit est
// `claude`). 9907 → 10525, correction de comportement, pas de la prose
// ajoutée sans raison.
//
// Re-mesuré le 2026-09-05 (SKILL-113, escalade E1 findings 8/9 de
// specs/skill-111.md) : `review-deep.md` ne nomme plus le geste « reprendre
// l'implémenteur », périmé par SKILL-111 côté skill mais resté intact ici —
// SKILL-111 s'était interdit d'écrire dans `steps/`. 10525 → 10535, quelques
// octets pour nommer le correcteur au lieu de l'implémenteur repris, pas un
// changement de fond.
//
// Rehaussé le 2026-09-12 (SKILL-122) : un TROISIÈME fichier, `escalades.md`,
// 15044 octets — le plus gros franchissement consenti sur ce plafond, et le
// premier à plus que doubler le dossier. Ce qui est entré : le corps de l'Étape
// 6.6.5 (les deux régimes d'écriture d'une escalade, la vérification du commit,
// le contenu requis par source, la forme du titre du `###`), retiré du même
// coup de `commands/sdd-run-ticket.md`, qui perd 13144 octets (PLAFOND_SKILL
// ci-dessus, ABAISSÉ dans le même commit). ⛔ Ce n'est donc PAS le déversoir
// contre lequel ce plafond a été posé : rien n'est ajouté nulle part, du texte
// change de fichier — et de RÉGIME de lecture. Le skill est relu à CHAQUE tour
// de l'orchestrateur ; ce corps-ci n'est lu que sur l'une des trois sources de
// l'étape, soit au moins 3 cycles sur 10 (68 fiches de `sdd-metrics/cycles` sur
// 228 portent une disposition `E1`/`E3` au 2026-09-12 ; ce ratio est un
// PLANCHER — la fiche n'enregistre que la première des trois sources).
// ⛔ Et c'est exactement pourquoi l'Étape 6.8 (mesure) N'entre PAS ici : elle
// s'exécute à 100 % des cycles, donc l'y verser déplacerait le coût au lieu de
// le comprimer, et son pointeur devrait inventer un `conditionRe` faux. Le
// critère d'entrée dans ce dossier reste la CONDITIONNALITÉ de la lecture, pas
// la taille de la section. Re-mesuré avec `mesureDossier()` (`npx vitest run
// skill-size-ceiling`) APRÈS rédaction définitive, jamais estimé par delta.
// Avant SKILL-122 : 10535, que le dossier atteignait EXACTEMENT (marge nulle).
//
// Re-mesuré le 2026-09-12 (SKILL-122, findings 1, 3 et 8 de la gate) : 25382 →
// 25579, dans le même commit et sur le même fichier — la valeur ci-dessus est
// celle du texte définitif, pas du premier jet. Deux corrections de texte,
// aucun contenu neuf :
//   - la seconde réécriture de deixis du bullet « Plusieurs escalades »
//     (`§ ci-dessous` → une référence nommée) cesse de reproduire le littéral
//     « Une seule contrainte de forme », qui est l'ancre `from` de
//     `paragrapheD1` dans `escalation-tag-position-coherence.test.js` — une
//     seconde occurrence PLUS HAUT dans le fichier y ferait démarrer la tranche
//     « D1 » à la mauvaise ligne. ⛔ Cette réécriture n'est PAS facultative :
//     le garde-fou de deixis de SKILL-68 D3 scope à la PHRASE (groupe de lignes
//     d'indentation croissante), et le bullet « Régime `same-repo` » n'en fait
//     qu'UNE, de son titre jusqu'au point 4 — elle mentionne donc
//     `<!-- APPEL:escalade -->`, et toute deixis relative qu'elle contient
//     rougit, y compris celle-ci. Vérifié en la restaurant : rouge ;
//   - la section de clôture cesse d'annoncer `<CHEMIN_RAPPORT>` comme une
//     valeur « déjà résolue à l'entrée » — elle ne l'est ni en dosage `light`,
//     où elle n'existe pas, ni en `deep`, où l'Étape 6.3 l'attribue indexée par
//     relecteur.
//
// Rehaussé le 2026-09-12 (SKILL-128, § Portée 1) : 25579 → 25646, une seule
// correction de renvoi dans `escalades.md` — `(§ ci-dessus)`, qui pointait
// dans le vide (l'énumération des trois sources est restée dans le skill,
// D3 de SKILL-54), devient `(§ « Étape 6.6.5 », hors de ce fichier — son ⛔
// d'entrée les énumère)`. Aucun contenu neuf, pas de section rapatriée — le
// renvoi reste sortant (specs/skill-128.md, § Décision). Re-mesuré avec
// `mesureDossier()` (`npx vitest run skill-size-ceiling`) APRÈS rédaction
// définitive, jamais estimé par delta.
//
// Re-rehaussé le 2026-09-12 (SKILL-128, gate de ce ticket, finding 5) : 25646
// → 25785. Le renvoi ci-dessus collisionnait avec le titre qui ouvre CE
// MÊME fichier (`## Étape 6.6.5`, identique) et avec le ⛔ local qui suit —
// un lecteur cherchant « § « Étape 6.6.5 » » le trouvait sur PLACE, sur la
// mauvaise source (le ⛔ local n'énumère que la troisième des trois
// sources). Reformulé en `(§ « Étape 6.6.5 » du skill — pas le titre
// identique qui ouvre CE fichier : son ⛔ local, juste au-dessus, n'énumère
// QUE la troisième source ; l'énumération complète des trois vit au niveau
// du skill)`. Toujours aucun contenu neuf, aucune section rapatriée — le
// renvoi reste sortant. Re-mesuré avec `mesureDossier()`
// (`npx vitest run skill-size-ceiling`) APRÈS rédaction définitive, jamais
// estimé par delta : le dossier atteint EXACTEMENT ce plafond (marge
// nulle).
//
// Re-rehaussé le 2026-09-18 (SKILL-139) : 25785 → 25950, soit +165 octets.
// `steps/cross-repo.md`, § « Variante cross-repo », montrait un récap en UN
// SEUL bloc se fermant sur sa question — la forme d'avant D1 de
// specs/skill-134.md, celle que `recap-bandeau-gate-coherence.test.js`
// rougirait partout ailleurs. Or l'Étape 4.5 de `commands/sdd-run-ticket.md`
// fait lire ce fichier EN ENTIER juste avant l'Étape 5 : l'agent cross-repo
// lisait cet exemple périmé immédiatement avant d'émettre son propre récap, et
// c'est le seul mode où la gate mord. Le transcrit passe aux deux blocs — une
// ligne d'en-tête de gate, une ligne de signal `(i) cross-repo — …`, deux
// lignes vides de séparation ; la question, elle, est CONSERVÉE (D3/D5 de
// specs/skill-139.md). Aucune section rapatriée, aucun contenu neuf hors de ce
// transcrit.
//
// ⚠️ Ce rehaussement est une DÉCISION DE PORTÉE, pas un geste conventionnel
// (`rules/maturation.md`, § « Portée conventionnelle », condition 3) — et il
// contredit le § Portée de specs/skill-139.md, qui annonçait « aucun
// rehaussement attendu » sur une marge de 903 octets. Ce 903 vient d'un moyen
// de constat FAUX, cité dans la spec : il sommait
// `readFileSync(...,'utf8').length`, c'est-à-dire des unités UTF-16, là où
// `mesureFichier` ci-dessus somme des OCTETS UTF-8. Sur des fichiers pleins
// d'accents et d'emojis, l'écart valait exactement les 903 « octets » de marge
// annoncés : la marge réelle était NULLE, comme le disait déjà la ligne
// ci-dessus. ⛔ Ne re-constate jamais ce plafond avec `.length` — le seul
// oracle est `npx vitest run skill-size-ceiling`.
//
// Re-mesuré avec `mesureDossier()` APRÈS rédaction définitive, jamais estimé
// par delta : le dossier atteint EXACTEMENT ce plafond (marge nulle).
//
// Rehaussé le 2026-09-25 (SKILL-135, D1, P2) : 25950 → 26507.
// `steps/review-deep.md`, § Étape 6.4.5, gagne le gabarit fermé
// `Agrégation : R = <R> → U = <U> · correspondance complète` (placé APRÈS les
// deux contrôles obligatoires, c'est là qu'ils vivent), la même phrase qu'en
// P1 sur l'enchaînement du correcteur (Étape 6.5) dans le MÊME message et
// l'exclusion sur STOP d'un des deux contrôles, et `<R>`/`<U>` ajoutés à la
// section « Substitutions déjà résolues à l'entrée de ce fichier » — ni l'un
// ni l'autre n'y étaient déclarés avant ce ticket (`grep -n "<R>\|<U>"
// steps/review-deep.md` ne rendait que la mention littérale de
// `TOTAL_UNIQUES: <U>`, pas une déclaration de substitution). Re-mesuré avec
// `mesureDossier()` (`npx vitest run skill-size-ceiling`) APRÈS rédaction
// définitive, jamais estimé par delta.
//
// Rehaussé le 2026-09-25 (SKILL-135, reprise findings) : 26507 → 26787.
// `steps/review-deep.md` gagne l'exception `U = 0` à l'enchaînement du
// correcteur dans le même message, et la section « Substitutions déjà
// résolues » corrige son décompte (quatre valeurs, pas deux) et précise que
// `<U>` est produit par l'agrégateur, pas résolu en amont. Re-mesuré avec
// `npx vitest run skill-size-ceiling` APRÈS rédaction définitive.
//
// ABAISSÉ le 2026-09-26 (SKILL-150, § Portée 4 et 6) : 26787 → 26656. Le
// transcrit de `steps/cross-repo.md`, § « Variante cross-repo », perd son bloc
// de gate — en-tête, ligne de signal `(i) cross-repo — …`, question et réponse
// `[utilisateur] oui` — : un id trouvé seulement dans `$HOME/.claude` est une
// résolution déterministe, qui n'arme plus la gate (D2 de specs/skill-150.md).
// Les Étapes 4.5 et 5.7 du même fichier cessent de renvoyer à une
// « confirmation » que le cross-repo ne rend plus. Même doctrine, marge
// nulle : re-mesuré avec `npx vitest run skill-size-ceiling` APRÈS rédaction
// définitive.
//
// Rehaussé le 2026-10-15 (SKILL-173, § Portée 4, specs/skill-173.md) : 26656 →
// 42113 (+15457). `steps/` porte désormais aussi les fichiers d'étape de
// `/mature` — `mature-challenge.md`, `mature-inventaire.md` et
// `mature-ouverture.md` —, dont le consommateur n'est PAS un cycle de
// `/sdd-run-ticket` mais l'orchestrateur de `/mature`. Du texte DÉPLACÉ hors de
// `commands/mature.md` (verbatim, à trois exceptions près : les déictiques de
// lieu, la phrase « ce fichier-ci » de l'inventaire, un paragraphe de
// substitutions), pas de la prose neuve ; il n'est lu que quand sa condition
// tient. Même doctrine, marge nulle : re-mesuré avec `npx vitest run
// skill-size-ceiling` APRÈS rédaction définitive, jamais estimé par delta.
//
// Rehaussé le 2026-10-26 (SKILL-199, § Portée 4) : 42113 → 55415 (+13302). Le
// fichier pesait EXACTEMENT l'ancien plafond. `steps/` porte désormais aussi
// `steps/refonte-ecran-gabarits.md`, les cinq gabarits du skill global
// `/refonte-ecran` (brief commun et format de rendu, consignes des sept rôles,
// synthèse, registre des décisions, exigences de l'outil de maquette), dont le
// consommateur n'est PAS un cycle de `/sdd-run-ticket` mais l'orchestrateur de
// `/refonte-ecran`, qui le lit une fois à la question d'entrée. Du texte NEUF
// (repris du matériau d'un autre dépôt et rendu générique), pas de la prose
// déménagée d'un skill existant : c'est une surface de plus, pas un transfert.
// Même doctrine, marge nulle : re-mesuré avec `npx vitest run
// skill-size-ceiling` APRÈS rédaction définitive, jamais estimé par delta.
//
// Rehaussé le 2026-10-29 (SKILL-201, § Portée 3) : 55415 → 55481 (+66). Le
// fichier pesait EXACTEMENT l'ancien plafond. `steps/refonte-ecran-gabarits.md`
// déclare le trou `<DOSSIER_ORCHESTRATION>` et les gabarits 2, 3 et 4 écrivent
// leur fichier sous lui : des chemins de fichier, pas de la prose déplaçable —
// d'où rehausser plutôt que scinder ou réduire. Même doctrine, marge nulle :
// re-mesuré avec `npx vitest run skill-size-ceiling` APRÈS rédaction définitive,
// jamais estimé par delta.
//
// Rehaussé le 2026-10-30 (SKILL-205, § Portée 4) : 55481 → 66141 (+10660). Le
// fichier pesait EXACTEMENT l'ancien plafond. `steps/` porte désormais aussi
// `steps/axes-site-gabarits.md`, les trois gabarits du mode par défaut du skill
// global `/axes-site` (brief commun et format de rendu, consignes des cinq rôles
// transversaux, carte des pages à refondre), dont le consommateur n'est PAS un
// cycle de `/sdd-run-ticket` mais l'orchestrateur de `/axes-site`, qui le lit
// une fois à la question d'entrée. Du texte NEUF (le brief et le format de rendu
// sont repris de `steps/refonte-ecran-gabarits.md`, gardés identiques par un
// test), pas de la prose déménagée d'un skill existant : c'est une surface de
// plus, pas un transfert. Même doctrine, marge nulle : re-mesuré avec `npx
// vitest run skill-size-ceiling` APRÈS rédaction définitive, jamais estimé par
// delta.
//
// Rehaussé le 2026-10-31 (SKILL-210, § Portée 5) : 66141 → 66790 (+649). Le
// fichier pesait EXACTEMENT l'ancien plafond. Les deux fichiers de gabarits
// déclarent et placent le trou `<NOTE_ACCES>` (brief commun et consignes de rôle
// qui prescrivent de jouer sur le site) : un trou de gabarit, pas de la prose
// déplaçable — d'où rehausser plutôt que scinder ou réduire. Même doctrine,
// marge nulle : re-mesuré avec `npx vitest run skill-size-ceiling` APRÈS
// rédaction définitive, jamais estimé par delta.
//
// Rehaussé le 2026-10-31 (SKILL-210, reprise findings, finding 3) : 66790 → 67112
// (+322). La déclaration du trou `<NOTE_ACCES>` en tête des deux fichiers de
// gabarits donne la phrase complète à écrire (« …, pas à l’adresse ; cette note
// l’emporte sur tout ordre d’ouvrir ou de jouer à l’adresse »), faute de quoi la
// consigne remplie gardait l’ordre « joue à l’adresse » à côté de la note. Même
// motif : un trou de gabarit, pas de la prose déplaçable. Re-mesuré avec
// `npx vitest run skill-size-ceiling` APRÈS rédaction définitive.
//
// Rehaussé le 2026-11-01 (SKILL-220, § Portée 4) : 67112 → 68696 (+1584). Le
// fichier pesait EXACTEMENT l'ancien plafond. `steps/refonte-ecran-gabarits.md`
// gagne le bloc `### Compléments marque` du gabarit 2 (les trois textes collés à
// la fin des consignes quand une règle de marque est retenue), la section
// « Impression contre personnalité » du gabarit 3 et la phrase du trait du
// gabarit 4 : du texte de gabarit, pas de la prose déplaçable — les compléments
// ne peuvent vivre que là où l'orchestrateur colle les consignes. Même motif que
// SKILL-210 : rehausser plutôt que scinder ou réduire. Re-mesuré avec
// `npx vitest run skill-size-ceiling` APRÈS rédaction définitive, jamais estimé
// par delta.
//
// Rehaussé le 2026-11-06 (SKILL-224, § Portée 3) : 68696 → 68734 (+38 sur
// le plafond, +40 sur le poids). Le dossier pesait 68694 octets (mesurés à
// `cat | wc -c`), à 2 octets sous l'ancien plafond. La puce « jeu de captures
// commun » du gabarit 1 de `steps/refonte-ecran-gabarits.md` (15488 → 15528)
// cesse de promettre « taille réelle » sans réserve et gagne « sauf échelle
// indiquée dans l'index » : les 2 octets de marge absorbent une part de la
// croissance, d'où +38 et non +40. Une phrase de gabarit, pas de la prose
// déplaçable — elle ne peut vivre que là où le relecteur lit son brief. Même motif que SKILL-210 et SKILL-220 : rehausser
// plutôt que scinder ou réduire. Re-mesuré avec `npx vitest run
// skill-size-ceiling` APRÈS rédaction définitive, sans marge, jamais estimé par
// delta.
//
// Rehaussé le 2026-11-20 (SKILL-242, § Portée 7, specs/skill-242.md) : 68734 →
// 76602 (+7868). Le dossier pesait 68605 octets, à 129 sous l'ancien plafond ;
// `steps/` porte désormais aussi `steps/revue-commun.md` (7997 octets), le socle
// que lisent les deux skills de revue d'écran — la barrière et le lancement des
// relecteurs vierges, l'accès au site, les écrans de référence —, dont les
// consommateurs ne sont PAS un cycle de `/sdd-run-ticket` mais les orchestrateurs
// de `/refonte-ecran` et du mode fondations de `/axes-site`, qui le lisent une
// fois à leur question d'entrée. Du texte DÉPLACÉ hors de `commands/refonte-ecran.md`
// et de `commands/axes-site.md` (non plafonnés, qui s'allègent de ce qui en part :
// verbatim, à quelques reformulations près, listées au message de commit — D3, plus
// l'en-tête, les ouvertures de section et les renvois, courts), pas de la prose
// neuve : c'est un transfert, d'où rehausser plutôt que scinder ou réduire. Même
// doctrine, marge nulle : re-mesuré avec `npx vitest run skill-size-ceiling` APRÈS
// rédaction définitive, jamais estimé par delta.
//
// Rehaussé le 2026-11-20 (SKILL-243, § Portée 7, specs/skill-243.md) : 76602 →
// 82762 (+6160 ; 82417 à la première passe, +345 pour la fiche du site à trois champs
// que la section commune énonce après la reprise des findings de revue). Le fichier
// pesait EXACTEMENT l'ancien plafond. `steps/` gagne la
// section `## La fiche d'objectif et l'usage` de `steps/revue-commun.md` (la fiche, sa
// barrière, la phrase de l'usage `aucune`), et les deux fichiers de gabarits gagnent
// leurs trous (`<USAGE>`, `<TACHES_PARCOURS>`, `<DESCRIPTION_SITE>` redéfini), la
// consigne du rôle 7 réécrite en inspection par parcours, la question à l'aveugle du
// rôle 1, les phrases des rôles 3 et 4, la section « Objectif lu à l'aveugle contre
// fiche » et la colonne « Tâche principale » de la carte : du texte de gabarit et de
// procédure NEUF, qui ne vit que là où l'orchestrateur et les relecteurs le lisent,
// pas de la prose déplaçable — d'où rehausser plutôt que scinder ou réduire. Même
// doctrine, marge nulle : re-mesuré avec `npx vitest run skill-size-ceiling` APRÈS
// rédaction définitive, jamais estimé par delta.
//
// Rehaussé le 2026-11-20 (SKILL-244, § Portée 7, specs/skill-244.md) : 82762 →
// 88557 (+5795 ; 88178 à la première passe, +379 pour les retours retenus, l'issue « non
// vérifié » qui entre dans la synthèse et le 🔎 posé à la suite de l'appui, que la section
// commune énonce après la reprise des findings de revue). `steps/` gagne la section `## La fiabilité des constats` de
// `steps/revue-commun.md` (la preuve et sa vérification, l'appui, la gravité retenue, le
// 🔎 d'office), les définitions de l'échelle de gravité et le format de la preuve aux
// deux gabarits 1, la nouvelle en-tête de tableau et la section « Non retrouvés » du
// gabarit 3 : du texte de procédure et de gabarit NEUF, que seul l'orchestrateur lit à la
// synthèse — pas de la prose déplaçable, d'où rehausser plutôt que scinder ou réduire.
// Même doctrine, marge nulle : re-mesuré avec `npx vitest run skill-size-ceiling` APRÈS
// rédaction définitive, jamais estimé par delta.
//
// Rehaussé le 2026-11-20 (SKILL-238, § Portée 6, D7, specs/skill-238.md) : mesuré
// 89411 sur une base à 76602 (+12809), rebasé sur SKILL-243 puis SKILL-244 (88557)
// → 101366. Le
// dossier pesait 76602 octets, EXACTEMENT l'ancien plafond ;
// `steps/` porte désormais aussi `steps/refus-agent.md` et
// `steps/desuivi-checkout-live.md`, les deux blocs que `commands/sdd-run-ticket.md`
// perd (cf. l'ABAISSEMENT de PLAFOND_SKILL du même jour) : du texte DÉPLACÉ,
// verbatim à quelques renvois près, plus pour chaque fichier son titre et son
// paragraphe Substitutions (gardes O1 et F3 de `commands-shape-coherence`),
// comptés. Ces deux fichiers sont lus SUR CONDITION (un refus du harnais, un
// `git rm --cached` en checkout live), pas à chaque cycle : c'est ce qui fait de
// l'extraction un gain pour le chemin nominal, d'où rehausser plutôt que scinder
// ou réduire. Même doctrine, marge nulle : mesuré avec `npx vitest run
// skill-size-ceiling` APRÈS rédaction définitive, jamais estimé par delta ; la
// valeur ci-dessous est re-mesurée après la résolution du conflit de rebase avec
// SKILL-243 et SKILL-244, les rehausses s'appliquant au même dossier.
//
// Rehaussé le 2026-11-20 (SKILL-245, § Portée 14, specs/skill-245.md) : 101366 →
// 103410 (+2044). Le dossier pesait EXACTEMENT l'ancien plafond (101366 octets,
// `cat steps/*.md | wc -c`, constaté au codage). `steps/` gagne, dans
// `steps/refonte-ecran-gabarits.md`, le trou `<X>`, les compléments au pluriel de
// l'en-tête du gabarit 2, les repères `[C<n>]` de la consigne du rôle 3, la consigne du
// rôle 6 (son dossier de captures), les deux sous-sections `### Complément phase 3.5` et
// `### Compléments phase 4` et la mention du repli du gabarit 3 ; et, dans
// `steps/revue-commun.md`, l'agent `relecteur-ecran` épinglé, son arrêt sans repli et
// les compléments au pluriel : du texte de gabarit et de procédure NEUF, qui ne vit que
// là où l'orchestrateur colle les consignes — pas de la prose déplaçable, d'où
// rehausser plutôt que scinder ou réduire. Même doctrine, marge nulle : re-mesuré avec
// `npx vitest run skill-size-ceiling` APRÈS rédaction définitive, jamais estimé par delta.
//
// Rehaussé le 2026-11-20 (SKILL-246, § Portée 8, specs/skill-246.md) : 103410 →
// 103498 (+88). Le dossier pesait EXACTEMENT l'ancien plafond (103410 octets,
// `cat steps/*.md | wc -c`, constaté au codage). `steps/` gagne, dans
// `steps/refonte-ecran-gabarits.md`, la clause « quand le fichier porte une section
// « Acquis à protéger », CHAQUE acquis » et l'intitulé « principe, décision ou acquis →
// statut » de la consigne du rôle 3 : du texte de gabarit NEUF, qui ne vit que là où
// l'orchestrateur colle la consigne — pas de la prose déplaçable, d'où rehausser plutôt
// que scinder ou réduire. Même doctrine, marge nulle : re-mesuré avec `npx vitest run
// skill-size-ceiling` APRÈS rédaction définitive, jamais estimé par delta.
//
// Rehaussé le 2026-11-20 (SKILL-247, § Portée 10, specs/skill-247.md) : 103498 →
// 103956 (+458). Le dossier pesait EXACTEMENT l'ancien plafond (103498 octets,
// `cat steps/*.md | wc -c`, constaté au codage sur l'état rebasé de SKILL-245 et
// SKILL-246). `steps/` gagne, dans `steps/refonte-ecran-gabarits.md`, gabarit 4, la
// section « Décisions de la phase 2 » (les décisions que le test « principe ou décision »
// fait naître n'ont pas de groupe de synthèse, et en `--audit` pas de synthèse) et la
// phrase qui la décrit : du texte de gabarit NEUF, qui ne vit que là où l'orchestrateur
// écrit le registre — pas de la prose déplaçable, d'où rehausser plutôt que scinder ou
// réduire. Même doctrine, marge nulle : re-mesuré avec `npx vitest run
// skill-size-ceiling` APRÈS rédaction définitive, jamais estimé par delta.
//
// Rehaussé le 2026-11-20 (SKILL-248, § Portée 8, specs/skill-248.md) : 103956 →
// 117149 (+13193). Le dossier pesait EXACTEMENT l'ancien plafond (103956 octets,
// `cat steps/*.md | wc -c`, constaté au codage sur l'état de départ du ticket). `steps/`
// gagne `steps/refonte-ecran-controle.md`, le déroulé du mode `/refonte-ecran <écran>
// --controle` (question d'entrée et arrêts d'anomalie, six étapes, rendu, trace et ligne
// du registre), et, dans `steps/refonte-ecran-gabarits.md`, gabarit 3, la section « Avant /
// après » (deux tableaux, leurs sources, ses quatre régimes, sa réserve) : du texte NEUF,
// un mode d'emploi que l'orchestrateur ne lit que sur drapeau et un gabarit qu'il ne
// remplit qu'en phase 4, déjà sortis de la commande — pas de la prose déplaçable, d'où
// rehausser plutôt que scinder ou réduire. Le mode a gagné ensuite, à la revue, deux
// clauses (l'`etatSession` de la trace jamais repris par la configuration rejouée ; une
// trace faite par le navigateur de l'utilisateur, sans configuration de phase 0, lue dans
// `parametres.md`) : 115888 → 117149 (+1261). Même doctrine, marge nulle : re-mesuré avec
// `npx vitest run skill-size-ceiling` APRÈS rédaction définitive, jamais estimé par delta.
//
// Rehaussé le 2026-11-27 (SKILL-272, § Portée 10, specs/skill-272.md) : 117149 →
// 133055 (+15906). Le dossier pesait EXACTEMENT l'ancien plafond (117149 octets,
// `cat steps/*.md | wc -c`, constaté au codage sur l'état de départ du ticket). `steps/`
// gagne `steps/refonte-ecran-maquette.md`, le déroulé du mode `/refonte-ecran <écran>
// --maquette <fichier>` (question d'entrée et arrêts d'anomalie, six étapes, tri, fin,
// trace), dans `steps/refonte-ecran-gabarits.md` la consigne du rôle 8 « le doigt et
// l'accessibilité » et sa légende de synthèse, dans `steps/revue-commun.md` la preuve par
// fichier de sortie de mesure, et dans `steps/refonte-ecran-controle.md` la clause des
// traces `--maquette` : du texte NEUF, un mode d'emploi que l'orchestrateur ne lit que sur
// drapeau et une consigne qu'il ne colle qu'au lancement d'un rôle — pas de la prose
// déplaçable, d'où rehausser plutôt que scinder ou réduire. Même doctrine, marge nulle :
// re-mesuré avec `npx vitest run skill-size-ceiling` APRÈS rédaction définitive, jamais
// estimé par delta. Re-mesuré après le traitement des findings de la gate (reprise de
// l'accès, preuve « non retrouvé », socle du rôle 8, ordre de `parametres.md`, section
// omise de la synthèse, renvoi à § Les règles) : 133055 → 133863, soit +16714 sur l'état
// de départ.
const PLAFOND_STEPS = 133863;

// Octets (LF) de CLAUDE.md — le seul fichier chargé à CHAQUE session de
// CHAQUE projet, backlog-as-data ou non (contrairement à SKILL_FILE/
// PROMPTS_DIR/STEPS_DIR, qui ne sont lus que par un cycle /sdd-run-ticket).
// C'est délibérément la surface la plus chère du dépôt, donc le plafond le
// plus tôt posé — ce ticket (SKILL-91) est le premier qui y verse de la
// méthode plutôt que de la règle ; SANS ce plafond, `CLAUDE.md` deviendrait le
// déversoir que `prompts/` a failli être (même raison que PLAFOND_STEPS
// ci-dessus, D3 de specs/skill-91.md).
//
// Mesuré le 2026-08-28 (SKILL-91) : la méthode de maturation (quatre
// contrôles) ajoutée sous « ## Workflow obligatoire (SDD) ». Avant SKILL-91 :
// 16076 ; après ajout : 17642, EXACTEMENT — marge nulle, même doctrine que
// PLAFOND_SKILL/PLAFOND_PROMPTS ci-dessus (D3 de specs/skill-91.md : « mesurée
// APRÈS l'ajout »).
//
// Rehaussé le 2026-08-29 (SKILL-93) : cinquième contrôle ajouté (« Ouvrir le
// dépôt que la spec vise »). Avant SKILL-93 : 17642 ; après ajout : 18160,
// EXACTEMENT — même doctrine, marge nulle (D3 de specs/skill-93.md).
//
// Rehaussé le 2026-08-31 (SKILL-94) : la méthode passe à SEPT contrôles — le 6
// (ne jamais figer une valeur allouée en premier-arrivé) et le 7 (une clause
// qui énonce un état du dépôt cite la commande qui l'établit) — et gagne le
// rituel de fermeture d'escalade E1 (D3), la boucle de retour qui manquait :
// sans elle, une maturation fausse ne coûte rien à la méthode qui l'a laissée
// passer. Avant SKILL-94 : 18160 ; après ajout : 20537, EXACTEMENT — même
// doctrine, marge nulle. C'est le plus gros franchissement consenti sur ce
// plafond ; le suivant devra montrer ce qu'il retire, pas seulement ce qu'il
// ajoute.
//
// Réécrit le 2026-09-02 (SKILL-96), à budget CONSTANT — pas un rehaussement :
// le libellé du contrôle 7 ci-dessus est PÉRIMÉ depuis ce ticket, qui
// l'élargit à tout fait constatable — état du dépôt OU comportement d'une
// dépendance tierce — sans toucher au nombre de contrôles (toujours SEPT).
// Avant SKILL-96 : 20537 ; après réécriture : 20534, TROIS octets rendus.
// `PLAFOND_CLAUDE_MD` ne bouge PAS : la marge, nulle depuis SKILL-91, est
// désormais de 3 octets. C'est SKILL-97 (§ Hors-scope de specs/skill-96.md)
// qui devra montrer ce qu'il retire pour justifier un rehaussement.
//
// Re-mesuré le 2026-09-02 (SKILL-97), À LA BAISSE — 20534 → 11578, le seul
// motif de baisse admis par ce fichier : du contenu a RÉELLEMENT quitté
// `CLAUDE.md`, dans le commit qui l'en sort (même geste que SKILL-54 sur
// `commands/sdd-run-ticket.md` → `steps/*.md`, cf. PLAFOND_SKILL ci-dessus).
// Sont partis : la méthode de maturation, le rituel de fermeture d'escalade E1
// et l'échelle de choix du modèle → `rules/maturation.md` (PLAFOND_RULES
// ci-dessous), qui ne se charge qu'à l'ouverture d'un fichier de spec ; les
// listes de chemins mono-projet citées en anti-pattern sous « ## Règles de
// test » ; le détail du cas divergent de « ## Migrations Drizzle » (gardé chez
// le seul projet concerné, qui surcharge déjà la règle) ; et le mode d'emploi
// opératoire de « ### Environnement de test », dont la section désignait
// elle-même `prompts/impl-*.md` comme domicile depuis SKILL-25. Sans marge,
// même doctrine que ci-dessus : mesuré APRÈS la sortie, jamais estimé avant.
// ⛔ Ce que cette baisse n'autorise pas : rapatrier ici la méthode « juste le
// temps de ». Il n'y a plus la place — c'est exactement l'effet voulu.
//
// Re-mesuré le 2026-09-02 (SKILL-97, gate de revue — findings 1, 5, 8, 10) :
// 11578 → 12552, un REHAUSSEMENT à l'intérieur de la baisse ci-dessus, et la
// baisse nette du ticket reste de 7982 octets. Ce qui rentre, et pourquoi :
//   - le pointeur de maturation cesse d'affirmer que la règle s'auto-charge
//     TOUJOURS. Elle ne s'injecte qu'à la lecture d'un chemin qui matche son
//     glob RELATIVEMENT au répertoire de lancement de la session : jamais pour
//     la spec d'un autre dépôt (chemin en `..`, rejeté — or c'est le cas
//     nominal de la maturation cross-repo), ni pour un projet qui range ses
//     specs ailleurs (`spec/`, `docs/spec/`). Le pointeur énonce donc ses trois
//     trous et prescrit l'ouverture manuelle, avec la commande de résolution
//     `homedir()` que ce dépôt exige pour tout fichier à passer à `Read` (un
//     `~/…` littéral n'est pas développé). Sans ces lignes, la méthode
//     disparaissait du contexte EN SILENCE, et le pointeur certifiait le
//     contraire — le pire des deux mondes.
//   - « ### Environnement de test » retrouve la phrase qui nomme CE dépôt comme
//     relevant de la règle générique. `prompts/impl-same.md` § Étape 0.5 exige
//     cette confirmation NOMMÉE avant d'installer, et prescrit « sinon arrête
//     et signale » : la version réduite l'avait supprimée, ce qui bloquait tout
//     cycle same-repo sur `claude-config` au lieu de le laisser installer.
// Franchissement voulu (D8) : ces clauses sont neuves et corrigent deux défauts
// INTRODUITS par le premier jet de ce ticket, pas de la prose recopiée. Sans
// marge, comme toujours ici. Avant cette reprise : 11578.
//
// Rehaussé le 2026-09-02 (SKILL-100) : SKILL-97 avait écrit « ce pointeur ne
// résume rien — la méthode n'a qu'un domicile », et la gate de revue qui a
// suivi a constaté que la règle path-scopée ne se charge pas dans le cas
// nominal (cross-repo, projets aux specs ailleurs, session lancée au-dessus
// du projet) — trois cas où la méthode disparaît du contexte sans qu'aucun
// signal ne le dise. Ce ticket fait remonter les SEPT TITRES de contrôle
// (une ligne chacun, sans justification ni exemple) sous « ### Maturation —
// la méthode vit dans une règle, pas ici » ; le texte complet reste
// l'unique domicile de `rules/maturation.md`, inchangé. Avant SKILL-100 :
// 12552 ; après ajout : 13122, EXACTEMENT — même doctrine, marge nulle.
//
// Re-mesuré le 2026-09-02 (SKILL-100, gate de revue — finding 2) : le titre
// du contrôle 7 est ré-enroulé sur deux lignes (contenu identique, wrap
// purement éditorial) pour rejoindre la convention ~78 colonnes du reste du
// fichier, une fois l'extraction du noyau rendue robuste à ce cas. Avant
// cette reprise : 13122 ; après : 13125, EXACTEMENT — même doctrine, marge
// nulle.
//
// Réécrit le 2026-09-04 (SKILL-109), à budget CONSTANT — pas un
// rehaussement : le préambule du noyau (« ### Maturation — la méthode vit
// dans une règle, pas ici ») énumérait ce que porte `rules/maturation.md`
// (« les contrôles à passer avant d'écrire une clause, le rituel de
// fermeture d'une escalade E1, l'échelle de choix du modèle ») — un inventaire
// à TROIS membres, périmé depuis SKILL-104, qui a ajouté une quatrième
// SECTION (« Portée conventionnelle ») sans qu'il en tienne compte — la
// règle elle-même porte toujours SEPT contrôles, invariant vérifié ailleurs.
// L'énumération est remplacée par une formule non close (« elle porte tout
// ce qu'exige ce geste, et rien d'autre — les contrôles ci-dessous n'en sont
// qu'une part »), que la cinquième section à venir ne périmera pas. Avant
// SKILL-109 : 13125 ; après réécriture : 13109, SEIZE octets rendus.
// `PLAFOND_CLAUDE_MD` ne bouge PAS : la marge, nulle depuis SKILL-100, est
// désormais de 16 octets.
//
// Rehaussé le 2026-09-12 (SKILL-127, D5) : la section « Fichier > 800 lignes
// à découper avant d'y ajouter » (538 octets) est retirée et remplacée par
// « Découper un fichier : au jugement, pas à un seuil » (une règle sans
// aucun seuil chiffré, qui dit plus de choses — la contrainte réelle, le
// signal, deux interdits opératoires, la réserve, la date de constat — que
// les 538 octets qu'elle remplace). Avant SKILL-127 : 13109 ; après
// réécriture : 13589, RE-MESURÉ EXACTEMENT sur le fichier écrit. Marge
// nulle, même doctrine que SKILL-91/93/94/100/109.
//
// Rehaussé le 2026-10-24 (SKILL-193, D1) : la puce « Une suite que
// l'utilisateur a donnée, ou l'appel explicite d'un skill, vaut feu vert »
// entre dans § Comportement — elle vaut pour toute session, et seul le
// `CLAUDE.md` global est chargé partout. Avant SKILL-193 : 13589 ; après
// écriture : 14175, RE-MESURÉ EXACTEMENT sur le fichier écrit. Marge nulle,
// même doctrine.
const PLAFOND_CLAUDE_MD = 14175;

// Somme des octets (LF) de TOUS les rules/*.md, listés par lecture du dossier —
// même forme que PLAFOND_PROMPTS et PLAFOND_STEPS, et pour la même raison : un
// second fichier de règle déposé demain entrerait sinon hors plafond, en
// silence.
//
// Mesuré le 2026-09-02 (SKILL-97), au commit qui crée le dossier : 6607 octets,
// EXACTEMENT — marge nulle.
//
// Re-mesuré le 2026-09-02 (SKILL-97, gate de revue — finding 1) : 6607 → 6925.
// L'en-tête de `rules/maturation.md` affirmait, comme le pointeur de
// `CLAUDE.md`, être « chargée à l'ouverture d'un fichier de spec » — sans
// réserve. Elle énonce désormais la condition réelle (glob évalué RELATIVEMENT
// au répertoire de lancement de la session, donc muet sur un autre dépôt) et
// dit au lecteur pourquoi il peut légitimement la lire sans injection. Un
// fichier qui se décrit faux est pire que muet : il fait conclure au lecteur
// qu'il n'a rien à vérifier. Franchissement voulu (D8), sans marge.
//
// ⛔ Ce plafond naît AVEC le dossier, délibérément (même doctrine que
// PLAFOND_STEPS) : sans lui, `rules/` devient le déversoir que `prompts/` a
// failli être, et le bénéfice de SKILL-97 s'annule au troisième contenu qu'on y
// pousse. Il ne mesure PAS la même chose que PLAFOND_CLAUDE_MD : une règle
// path-scopée ne se paie qu'à la lecture d'un fichier qui matche son glob, pas
// à chaque session — mais « moins cher » n'est pas « gratuit », et la tentation
// de déplacer ici ce qu'on n'ose plus écrire dans `CLAUDE.md` est exactement le
// motif que ce fichier existe pour constater.
//
// Rehaussé le 2026-09-02 (SKILL-99, D4) : le renvoi « review a une échelle
// écrite (dosage à 3 cas dans /mature-epic) » de « Choix du modèle à la
// maturation » devient DEUX renvois — le FORMAT vers le dosage de challenge de
// `/mature` (§ Étape 5.5, désormais quatre cas), le CONTENU vers
// `commands/backlog.md` § Étape 1 — pour fermer les deux lectures possibles de
// la phrase d'origine (specs/skill-99.md, D4) sans laisser un nombre devenu
// faux (« 3 cas » en pointant `/mature`, qui en a quatre). Franchissement
// voulu (D8) : deux renvois où il y en avait un, pas de la prose recopiée.
// Avant SKILL-99 : 6925, que le fichier atteignait EXACTEMENT.
//
// Rehaussé le 2026-09-04 (SKILL-104, D3) : `rules/maturation.md` gagne le
// domicile CANONIQUE de la règle de portée conventionnelle — une section `###`
// propre (jamais un huitième contrôle numéroté, cf. D5 : il ferait rougir
// L1.4c, L1.4d et la plage « 1 à N » sur ses deux porteurs, tous à marge
// nulle), portant l'énoncé, ses trois conditions cumulatives et ses deux
// exclusions nommées. Franchissement voulu (D8) : c'est ici que le texte vit,
// les trois `prompts/` n'en portent qu'une projection vérifiée identique.
// Avant SKILL-104 : 7120, que le fichier atteignait EXACTEMENT.
//
// Re-mesuré le 2026-09-04 (SKILL-104, gate de revue — findings 3, 5 et 6) : le
// bloc canonique gagne les deux exclusions de condition 1 et la clause « la
// convention se cherche dans le dépôt où le ticket est livré » (report du même
// amendement que côté `prompts/`, l'identité étant tenue par test) ; la
// condition 3 est par ailleurs réécrite pour ne plus commencer par du gras juste
// après son numéro — sous cette forme, `titresDeControle()` de
// `__tests__/mature-skill-coherence.test.js` (MAT4), qui applique son motif au
// fichier ENTIER, la comptait comme un huitième titre de contrôle de la méthode.
// Avant cette reprise : 8841.
//
// Rehaussé le 2026-09-04 (SKILL-105, D2a) : le bloc canonique de la portée
// conventionnelle gagne TROIS MOTS — « ne s'escalade pas **au titre de la
// portée** ». Sans eux, la phrase se lisait « un finding levé dessus n'a pas de
// disposition », ce qui n'a aucune cellule dans l'énuméré fermé de l'Étape 6.6
// (`SKILL-104 · E1`, finding 1). ⛔ Rien d'autre du bloc ne change : les trois
// conditions cumulatives, les quatre exclusions nommées et le cas fondateur
// restent mot pour mot ce qu'ils sont. Le canonique est amendé EN PREMIER, comme
// son propre chapô le prescrit, puis reporté à l'identique dans les trois
// projections. Re-mesuré avec l'instrument du dépôt APRÈS rédaction. Avant
// SKILL-105 : 9316, que le dossier atteignait EXACTEMENT.
//
// Rehaussé le 2026-09-04 (SKILL-95, D1/D3) : l'item 5 de « Méthode de
// maturation » gagne une seconde source de permission — les garde-fous
// génériques de `prompts/impl-same.md` et `prompts/impl-cross.md` (dépôt
// `claude-config`) — et la règle de routage (D2) : une clause qu'ils
// bloquent change de destinataire au lieu d'être retirée de la spec. Le
// plafond est le seul rehaussé (D3) ; `PLAFOND_CLAUDE_MD` ne bouge pas (D7),
// le titre de l'item 5 étant inchangé. Re-mesuré avec l'instrument du dépôt
// APRÈS rédaction (reformulée findings de revue) — avant SKILL-95 : 9343,
// que le dossier atteignait EXACTEMENT.
//
// Abaissé le 2026-09-26 (SKILL-150, reprise findings) : 9659 → 9657.
// § « Choix du modèle à la maturation » : le format de `review` ne se décrit
// plus « je propose → l'utilisateur override » mais « je décide → le bandeau
// l'affiche » — le signal du dosage a quitté `/mature` (D1 de
// specs/skill-150.md), et le renvoi à l'Étape 5.5 disait l'inverse de sa
// cible. Réécrit à octets décroissants, jamais rehaussé. Re-mesuré avec
// `mesureDossier()` APRÈS rédaction définitive.
//
// Rehaussé le 2026-10-19 (SKILL-188, D1) : le contrôle 1 de « Méthode de
// maturation » gagne la prescription des porteurs FUTURS — le grep du nom couvre
// aussi `specs/` (tickets `todo`/`wip`), avec deux issues : le nommer dans la
// clause, ou poser un `blockedBy`. Le titre du contrôle ne change pas (D2) ;
// `PLAFOND_CLAUDE_MD` ne bouge pas. Re-mesuré avec l'instrument du dépôt APRÈS
// rédaction — avant SKILL-188 : 9016 octets (plafond 9657).
//
// Rehaussé le 2026-10-31 (SKILL-211) : la revue `/refonte-ecran
// page-plan-suivi` (commit 2f34b37) dépose deux règles d'écran, à l'emplacement
// que `/axes-site` et `/refonte-ecran` prescrivent (`rules/` du dépôt) :
// `rules/suivi.md` (glob `tools/suivi/**`, `commands/suivi.md`) et
// `rules/page-plan-suivi.md` (glob `tools/suivi/page.html`,
// `docs/maquettes/page-plan-suivi/**`). Elles ne se chargent que sur ces
// fichiers, jamais sur une maturation (`specs/**`). `maturation.md` ne bouge
// pas. Re-mesuré avec `mesureRules()` : 22885 octets.
//
// Rehaussé le 2026-10-31 (SKILL-214, § Portée 7, specs/skill-214.md) :
// 22885 → 23145 (+260). `rules/page-plan-suivi.md` gagne l'état d'un geste
// humain et la nature / gravité d'une alerte : P1 (« un geste humain **à
// faire** seulement en bas de page »), P7 (un geste déclaré fait vit, replié,
// dans « Gestes faits »), P10 (nature `regle`, alerte sans voie dans l'index,
// actives `haute` d'abord, « gestes faits » dans l'ordre du bas). Décision prise
// à la maturation, pas une escalade. Re-mesuré avec `mesureRules()`
// (`npx vitest run skill-size-ceiling`) APRÈS rédaction définitive, sans marge.
//
// Rehaussé le 2026-11-01 (SKILL-221, § Portée 2, specs/skill-221.md) :
// 23145 → 23506 (+361). `rules/maturation.md`, contrôle 4, gagne une phrase :
// une clause qui applique un principe du projet décliné d'une norme externe se
// relit aussi contre le critère de la norme (exemple fondateur : WCAG 2.5.3,
// Label in Name, A11Y-FIX-06). Décision D1 prise à la maturation, pas une
// escalade. Re-mesuré avec `mesureRules()` (`npx vitest run
// skill-size-ceiling`) APRÈS rédaction définitive, sans marge.
//
// Rehaussé le 2026-11-15 (SKILL-231, § Portée 1, specs/skill-231.md) :
// 23506 → 23655 (+149). `rules/page-plan-suivi.md`, P7, gagne le régime d'une
// voie bridée par la limite de 3 voies actives : « ○ en attente », pas bloquée,
// sa vague reste ouverte, sa carte dit sa raison. Le fichier pesait EXACTEMENT
// l'ancien plafond (marge nulle) : tout ajout le franchissait. Permission écrite
// de la spec (« le rehausser est permis, après re-mesure par l'instrument du
// dépôt »), pas une escalade. Re-mesuré avec `mesureRules()` (`npx vitest run
// skill-size-ceiling`) APRÈS rédaction définitive, sans marge.
//
// Rehaussé le 2026-11-25 (SKILL-262, § Portée 4, specs/skill-262.md) :
// 23655 → 23812 (+157). `rules/page-plan-suivi.md` gagne la clé `aMaturer` :
// P7 (la part « à maturer avant placement : N » du grand compteur, et un plan
// qui en a n'est pas « terminé »), P10 (la section « À maturer avant
// placement » entre « en attente » et « hors vagues » dans l'ordre du bas).
// Permission écrite de la spec, pas une escalade. Re-mesuré avec
// `mesureRules()` (`npx vitest run skill-size-ceiling`) APRÈS rédaction
// définitive, sans marge.
const PLAFOND_RULES = 23812;

// --- La mesure ---------------------------------------------------------------
//
// Quatre décisions, toutes vérifiées par S1 ci-dessous :
//
// 1. OCTETS, pas lignes — le coût réel est en tokens, dont l'octet est le proxy
//    le plus proche ; le nombre de lignes se truque en reformatant.
// 2. Contenu NORMALISÉ CRLF → LF avant mesure. Avant SKILL-136,
//    `commands/sdd-run-ticket.md` était `i/lf w/crlf` dans ce dépôt
//    (`core.autocrlf=true`, `commands/*.md` non couvert) : mesuré brut, il
//    pesait dans le working tree UN OCTET DE PLUS PAR LIGNE que dans l'index.
//    Le verrou universel de SKILL-136 (`.gitattributes`, `* text=auto eol=lf`)
//    couvre désormais `commands/*.md` pour tout checkout FUTUR — mais ne
//    réécrit AUCUN arbre existant (specs/skill-136.md, § « Ce que l'attribut
//    fait, et ce qu'il ne fait PAS ») : un checkout antérieur au ticket, non
//    encore réparé, peut donc encore mesurer `i/lf w/crlf` ici. La
//    normalisation reste due pour cette raison, indépendamment de l'état de
//    fin de ligne de la machine qui mesure — c'est tout l'objet de la
//    décision 2.
//    ⛔ Ce delta n'est PAS une constante : il vaut le nombre de lignes du
//    fichier, donc il bouge à chaque commit qui en ajoute ou en retire (1 306
//    octets au commit de SKILL-27 ; 1 353 avant sa compression, à 1 353 lignes).
//    Pour rehausser un plafond, RE-MESURE avec `mesure()` ci-dessous — ne
//    retranche jamais de la taille affichée par le disque un chiffre lu ici.
// 3. `Buffer.byteLength` en UTF-8, pas `.length` : le skill est truffé de ⛔ et
//    de ⚠️, qui pèsent 3 à 6 octets chacun et 1 à 2 unités de code.
// 4. Le chiffre se mesure APRÈS la compression, jamais avant (D9).

/** Octets UTF-8 d'un contenu, une fois ses fins de ligne normalisées en LF. */
export function mesure(contenu) {
  return Buffer.byteLength(contenu.replace(/\r\n/g, '\n'), 'utf8');
}

/** Octets normalisés d'un fichier du dépôt, désigné par son chemin relatif. */
function mesureFichier(rel) {
  return mesure(fs.readFileSync(path.join(REPO_ROOT, rel), 'utf8'));
}

/**
 * Liste RÉCURSIVE des `.md` d'un dossier du dépôt, en chemins relatifs à ce
 * dossier (séparateur `/`), triée.
 *
 * ⚠️ SKILL-97, reprise de gate : la version d'origine faisait un `readdirSync`
 * NON récursif. Le chargeur de règles du client, lui, descend dans les
 * sous-répertoires — un `rules/maturation/escalades.md` était donc injecté en
 * session tout en restant invisible de `PLAFOND_RULES`, exactement la porte que
 * ce plafond est né pour fermer. La récursion vaut pour les TROIS dossiers, pas
 * seulement `rules/` : `prompts/` et `steps/` sont plats aujourd'hui (la mesure
 * est donc inchangée à l'octet), et le jour où l'un gagne un sous-dossier, il
 * est couvert sans action — c'est la doctrine « couvert sans action » que leurs
 * propres commentaires réclament.
 *
 * Le parcours lui-même est PARTAGÉ (`helpers/md-recursifs.js`, promu par
 * SKILL-149) : ne pas le recoder ici — seul le retrait du préfixe `dir/` est
 * propre à ce fichier.
 */
function listeMdRecursive(dir) {
  return mdRecursifs(REPO_ROOT, dir)
    .map((rel) => rel.slice(dir.length + 1))
    .sort();
}

/**
 * Mesure de `prompts/` : la liste vient de la LECTURE DU DOSSIER, jamais d'un
 * tableau de noms. `prompts/aggregator.md` (SKILL-26) sera donc couvert sans
 * action, exactement comme le `.gitattributes` le couvre déjà.
 */
function mesureDossier(dir) {
  const fichiers = listeMdRecursive(dir);
  let octets = 0;
  for (const nom of fichiers) octets += mesureFichier(`${dir}/${nom}`);
  return { fichiers, octets };
}

/**
 * L'assertion « la liste mesurée est exactement celle du dossier », POSÉE UNE
 * FOIS pour les trois dossiers.
 *
 * ⚠️ SKILL-97, reprise de gate : elle était recopiée à l'identique trois fois,
 * chaque copie refaisant SON `readdirSync` — alors que deux fonctions plus haut
 * le fichier pose la doctrine inverse (« la fonction est PARTAGÉE plutôt que
 * recopiée — deux mesures recopiées divergent en silence, et l'assouplissement
 * de l'une … laisserait l'autre derrière »). Passer `mesureDossier` en récursif
 * était précisément cet assouplissement : les trois copies non récursives
 * seraient restées vertes en comparant deux listes tronquées de la même façon.
 */
function itListeEgaleAuDossier(dir, mesureur) {
  it('la liste mesurée est exactement celle du dossier, sous-dossiers compris', () => {
    const { fichiers } = mesureur();
    const surDisque = listeMdRecursive(dir);
    expect(
      surDisque.length,
      `${dir}/ ne contient aucun .md — ce test n'a rien vérifié.`
    ).toBeGreaterThan(0);
    expect(
      fichiers,
      `La mesure de ${dir}/ ne couvre pas tous les .md du dossier : un fichier ` +
        `peut y entrer hors plafond, en silence — y compris dans un ` +
        `sous-dossier, que le chargeur du client lit et qu'un readdirSync à ` +
        `plat ne voit pas.`
    ).toEqual(surDisque);
  });
}

const mesurePrompts = () => mesureDossier(PROMPTS_DIR);

// SKILL-54 : même lecture de dossier pour `steps/`. La fonction est PARTAGÉE
// plutôt que recopiée — deux mesures recopiées divergent en silence, et
// l'assouplissement de l'une (ex. tolérer un sous-dossier) laisserait l'autre
// derrière.
const mesureSteps = () => mesureDossier(STEPS_DIR);

// SKILL-97 : même lecture de dossier pour `rules/`, et pour la même raison que
// SKILL-54 invoquait au-dessus — la fonction est PARTAGÉE, pas recopiée.
const mesureRules = () => mesureDossier(RULES_DIR);

describe('S1 (SKILL-27) — la mesure elle-même est normalisée', () => {
  // ⚠️ Mutation : retirer la normalisation CRLF → LF de `mesure` → rouge. Sans
  // elle, le plafond bouge d'un octet PAR LIGNE selon `core.autocrlf` (1 306
  // octets sur le skill au commit de SKILL-27), sans qu'un seul mot ait changé
  // dans le fichier.
  it('rend la même valeur pour un contenu CRLF et son équivalent LF', () => {
    expect(
      mesure('a\r\nb\r\n'),
      'La mesure dépend des fins de ligne : le plafond deviendrait une propriété ' +
        'de la config git de la machine, pas du contenu du fichier.'
    ).toBe(mesure('a\nb\n'));
  });

  // ⚠️ Mutation : passer à `.length` (unités de code) → rouge.
  it('compte des OCTETS UTF-8, pas des unités de code', () => {
    expect(
      mesure('⛔'),
      'La mesure compte des unités de code : un skill truffé de ⛔ et de ⚠️ ' +
        'pèserait deux à six fois moins que ce qu’il coûte réellement.'
    ).toBe(3);
  });
});

describe('S2 (SKILL-27) — plafond de commands/sdd-run-ticket.md', () => {
  // ⚠️ Mutation : ajouter un paragraphe au skill → rouge. C'est le SEUL rouge
  // que ce plafond puisse produire, et la seule preuve qu'il mord.
  it(`${SKILL_FILE} tient sous PLAFOND_SKILL (${PLAFOND_SKILL} octets)`, () => {
    const octets = mesureFichier(SKILL_FILE);
    expect(
      octets,
      `${SKILL_FILE} pèse ${octets} octets (LF), au-dessus du plafond ` +
        `${PLAFOND_SKILL}. Si ce grossissement est LÉGITIME (un ticket qui ` +
        `ajoute une consigne), re-mesure et rehausse PLAFOND_SKILL dans TON ` +
        `commit — c'est une édition d'une ligne, faite pour être visible dans ` +
        `le diff. S'il vient d'une prose explicative ou d'un mode d'emploi ` +
        `recopié, c'est la régression que ce plafond existe pour attraper.`
    ).toBeLessThanOrEqual(PLAFOND_SKILL);
  });
});

describe('S3 (SKILL-27) — plafond de prompts/', () => {
  // ⚠️ Mutation : déposer un prompts/*.md supplémentaire, ou déplacer un
  // paragraphe du skill vers un mode d'emploi → rouge. La compression du volet
  // A ne DÉMÉNAGE jamais : ce plafond le verrouille mécaniquement.
  it(`la somme des prompts/*.md tient sous PLAFOND_PROMPTS (${PLAFOND_PROMPTS} octets)`, () => {
    const { fichiers, octets } = mesurePrompts();
    expect(
      octets,
      `prompts/ pèse ${octets} octets (LF) au total (${fichiers.join(', ')}), ` +
        `au-dessus du plafond ${PLAFOND_PROMPTS}. Comprimer le skill en ` +
        `déplaçant sa prose ici n'est pas comprimer — c'est déménager.`
    ).toBeLessThanOrEqual(PLAFOND_PROMPTS);
  });

  // ⚠️ Mutation : figer la liste mesurée à un tableau de trois noms → rouge le
  // jour où un quatrième mode d'emploi apparaît, alors qu'il entrerait
  // autrement en silence, HORS plafond.
  itListeEgaleAuDossier(PROMPTS_DIR, mesurePrompts);
});

describe('S5 (SKILL-54) — plafond de steps/', () => {
  // ⚠️ Mutation : déplacer un paragraphe de plus du skill vers un steps/*.md
  // sans re-mesurer → rouge. C'est ce plafond, et lui seul, qui empêche
  // `steps/` de devenir le déversoir où le skill se viderait sans que rien ne
  // le constate (D2).
  it(`la somme des steps/*.md tient sous PLAFOND_STEPS (${PLAFOND_STEPS} octets)`, () => {
    const { fichiers, octets } = mesureSteps();
    expect(
      octets,
      `steps/ pèse ${octets} octets (LF) au total (${fichiers.join(', ')}), ` +
        `au-dessus du plafond ${PLAFOND_STEPS}. Le lecteur de steps/ est ` +
        `l'ORCHESTRATEUR : y verser de la prose qu'il lit à chaque cycle ne ` +
        `comprime rien, ça déplace le coût.`
    ).toBeLessThanOrEqual(PLAFOND_STEPS);
  });

  // ⚠️ Mutation : figer la liste mesurée à un tableau de deux noms → rouge le
  // jour où un troisième fichier d'étape apparaît, alors qu'il entrerait
  // autrement en silence, HORS plafond. Même garde que pour prompts/.
  itListeEgaleAuDossier(STEPS_DIR, mesureSteps);

  // ⚠️ Mutation : mesurer `steps/` en réutilisant `mesurePrompts()` (ou
  // l'inverse) → rouge. Les deux dossiers ont des lecteurs DIFFÉRENTS et des
  // plafonds distincts ; les confondre rendrait un franchissement de l'un
  // absorbable par la marge de l'autre.
  it('steps/ et prompts/ sont mesurés séparément, sur des listes disjointes', () => {
    const steps = mesureSteps().fichiers;
    const prompts = mesurePrompts().fichiers;
    expect(steps.length).toBeGreaterThan(0);
    expect(prompts.length).toBeGreaterThan(0);
    expect(
      mesureSteps().octets,
      `steps/ et prompts/ rendent la même mesure — les deux dossiers sont ` +
        `probablement confondus.`
    ).not.toBe(mesurePrompts().octets);
  });

  // ⚠️ Mutation : retirer le commentaire daté de SKILL-246 au-dessus de
  // `PLAFOND_STEPS` → rouge. Le rehaussement du plafond n'est consenti qu'avec sa
  // trace (SKILL-246, § Portée 8, cas 10) : sans elle, une valeur qui monte ne dit
  // plus pourquoi. La recherche est ancrée sur une ligne de commentaire `// ` et
  // l'expression régulière échappe ses parenthèses : la ligne de ce test ne s'y
  // reconnaît pas elle-même.
  it('SKILL-246 : le rehaussement de PLAFOND_STEPS est daté et cite sa spec', () => {
    const source = fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').replace(/\r\n/g, '\n');
    expect(source).toMatch(/^\/\/ Rehaussé le 2026-11-20 \(SKILL-246, § Portée 8, specs\/skill-246\.md\)/m);
  });

  // ⚠️ Mutation : retirer le commentaire daté de SKILL-247 au-dessus de `PLAFOND_STEPS`
  // → rouge (SKILL-247, § Portée 10, cas 11). Même ancrage que le cas SKILL-246.
  it('SKILL-247 : le rehaussement de PLAFOND_STEPS est daté et cite sa spec', () => {
    const source = fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').replace(/\r\n/g, '\n');
    expect(source).toMatch(/^\/\/ Rehaussé le 2026-11-20 \(SKILL-247, § Portée 10, specs\/skill-247\.md\)/m);
  });

  // ⚠️ Mutation : retirer le commentaire daté de SKILL-272 au-dessus de `PLAFOND_STEPS` → rouge
  // (SKILL-272, § Portée 10, Tests). Même ancrage que les cas SKILL-246 et SKILL-247.
  it('SKILL-272 : le rehaussement de PLAFOND_STEPS est daté et cite sa spec', () => {
    const source = fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').replace(/\r\n/g, '\n');
    expect(source).toMatch(/^\/\/ Rehaussé le 2026-11-27 \(SKILL-272, § Portée 10, specs\/skill-272\.md\)/m);
  });
});

describe('S6 (SKILL-91) — plafond de CLAUDE.md', () => {
  // ⚠️ Mutation : ajouter ~3000 octets à CLAUDE.md → rouge. C'est le SEUL
  // rouge que ce plafond puisse produire, et la seule preuve qu'il mord — même
  // forme que S2/S5 ci-dessus.
  it(`${CLAUDE_FILE} tient sous PLAFOND_CLAUDE_MD (${PLAFOND_CLAUDE_MD} octets)`, () => {
    const octets = mesureFichier(CLAUDE_FILE);
    expect(
      octets,
      `${CLAUDE_FILE} pèse ${octets} octets (LF), au-dessus du plafond ` +
        `${PLAFOND_CLAUDE_MD}. Si ce grossissement est LÉGITIME (un ticket qui ` +
        `ajoute une règle globale), re-mesure et rehausse PLAFOND_CLAUDE_MD ` +
        `dans TON commit — c'est une édition d'une ligne, faite pour être ` +
        `visible dans le diff. ${CLAUDE_FILE} est chargé à CHAQUE session de ` +
        `CHAQUE projet : c'est la surface la plus chère du dépôt à laisser ` +
        `grossir sans contrôle.`
    ).toBeLessThanOrEqual(PLAFOND_CLAUDE_MD);
  });
});

describe('S7 (SKILL-97) — plafond de rules/', () => {
  // ⚠️ Mutation : déposer un `rules/*.md` supplémentaire, ou rapatrier ici un
  // paragraphe de plus de `CLAUDE.md` → rouge. Sortir la méthode de la surface
  // payée à chaque session n'est pas la comprimer : sans ce plafond, c'est un
  // déménagement, et `rules/` reprend en silence le rôle de déversoir.
  it(`la somme des rules/*.md tient sous PLAFOND_RULES (${PLAFOND_RULES} octets)`, () => {
    const { fichiers, octets } = mesureRules();
    expect(
      octets,
      `rules/ pèse ${octets} octets (LF) au total (${fichiers.join(', ')}), ` +
        `au-dessus du plafond ${PLAFOND_RULES}. Une règle path-scopée coûte ` +
        `moins cher que CLAUDE.md — elle ne coûte pas RIEN : elle est chargée ` +
        `en entier dès qu'un fichier matche son glob.`
    ).toBeLessThanOrEqual(PLAFOND_RULES);
  });

  // ⚠️ Mutation : figer la liste mesurée au seul `maturation.md` → rouge le
  // jour où une seconde règle apparaît, alors qu'elle entrerait autrement en
  // silence, HORS plafond. Même garde que pour prompts/ et steps/ — et c'est
  // pourquoi ce plafond couvre le DOSSIER, pas le fichier de ce ticket.
  //
  // ⚠️ Reprise de gate : le chargeur de règles du client descend dans les
  // SOUS-DOSSIERS. `rules/maturation/escalades.md` était donc chargé en session
  // tout en restant hors de cette mesure — d'où la récursion de
  // `listeMdRecursive`, et cette assertion partagée qui la contrôle.
  itListeEgaleAuDossier(RULES_DIR, mesureRules);
});

// S4 (SKILL-27) — RETIRÉ par SKILL-26 (2026-08-22), comme prévu par son propre
// commentaire : « RETIRABLE par le ticket qui fait LÉGITIMEMENT regrossir le
// skill au-delà de TAILLE_AVANT_SKILL (D8), dans SON commit, et lui seul. »
// PLAFOND_SKILL (72131) est désormais AU-DESSUS de TAILLE_AVANT_SKILL (71924,
// mesuré 2026-08-20 au commit 996606e) : l'agrégateur (Étape 6.4.5, bloc
// `<!-- APPEL:aggregator -->`) fait légitimement regrossir le skill au-delà de
// sa taille d'avant compression. Le retrait de S4 n'emporte pas celui de S2/S3,
// qui restent au-dessus et mordent toujours.
