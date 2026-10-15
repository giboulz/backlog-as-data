---
id: SKILL-152
title: Reprise sans conversation vivante : repli ECRIT quand SendMessage disparait — sinon la passe laisse un ticket wip et des findings non disposes
type: ticket
status: wont
priority: must
---

# SKILL-152

> ⛔ **Caduc (`wont`, 2026-09-26).** La prémisse est périmée : SKILL-111 (`8794bb8`,
> « Étape 6.5 — correcteur neuf en mode nominal, SendMessage retiré ») a fait du correcteur
> **neuf** sur le même worktree, findings verbatim, le **seul** mode de l'Étape 6.5 de
> `/sdd-run-ticket` — exactement le repli que ce ticket demandait d'écrire.
> `__tests__/impl-fix-wiring-coherence.test.js` interdit même le mot `SendMessage` dans le
> skill. Le manque voisin (refus transitoire du lancement `Agent`) reste une anomalie qui
> arrête la passe ; il est nommé hors-scope de [SKILL-153](specs/skill-153.md).
> Arbitrage utilisateur : option (a), `/mature` du 2026-09-26.

## Problème

`/sdd-run-ticket` Étape 6.5 reprend l'implémenteur par **`SendMessage`** — « son contexte
est intact, il ne recharge rien ». Ce verbe a **disparu pour des sessions entières**, sous
**deux formes distinctes** :

1. **refus annoncé** — `No such tool available: SendMessage. SendMessage is disabled for
   this session, in subagents as well as here.` Refus dur et global, rien à retenter ;
2. **absence pure, sans message** — le verbe n'est pas dans la liste d'outils,
   `ToolSearch "select:SendMessage"` rend « No matching deferred tools found », et
   `ListAgents` ne liste que les sessions paires, jamais les subagents de la session.

⚠️ **Le symptôme à reconnaître est donc l'absence, pas le refus** : un orchestrateur qui
chercherait le message de la forme 1 ne le trouverait pas dans la forme 2.

**n = 2 sessions, 3 cycles** (SKILL-95 en `light`, puis SKILL-109 et SKILL-110 en `deep`
cross-repo, tous le 2026-09-04). Source :
`memory/candidates/candidate-sendmessage-desactive-casse-la-reprise.md`.

### Ce que la règle générale produit si on l'applique

Les Règles strictes du skill disent « si une étape échoue, stopper ». Appliqué ici, ça
laisse : **le ticket en `wip`**, les findings **constatés et non disposés**, et un
**worktree monté**. Tant que l'utilisateur est devant sa conversation, c'est une gêne.
**Dans une passe non surveillée — l'objet de [SKILL-153](specs/skill-153.md) — c'est un
abandon silencieux**, et le suivant de la file ne part jamais.

### Le repli existe déjà en pratique, et il n'est écrit nulle part

Un implémenteur **neuf** sur le **même** worktree, avec le pointeur de mode d'emploi et
les findings verbatim. **3 cycles sur 3 sont allés au bout** : 4/4 findings corrigés sur
SKILL-95, 6/6 disposés sur SKILL-109, 3 corrigés + 2 escaladés E1 sur SKILL-110.

Le candidat note ce que ce repli **préserve** et ce qu'il **coûte** :

- préservé — la barrière qui compte (l'implémenteur ignore le nombre de relecteurs et le
  dosage) ; et l'agent neuf **sait encore refuser de trancher le *quoi*** : sur SKILL-110
  il a escaladé deux findings en E1 au lieu de tout corriger, ce qui était le risque le
  plus plausible du repli ;
- perdu — il **ne se souvient pas de ses propres arbitrages** d'implémentation, donc un
  finding qui conteste un choix délibéré lui arrive **sans son motif**. Non manifesté sur
  ces trois cycles, mais réel.

> « Un dispositif dont l'unique mécanisme de reprise peut disparaître pour toute une
> session mérite un repli **écrit**, pas improvisé au cas par cas. »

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

## Matière pour la maturation (non arbitrée)

⚠️ **Ce ticket doit être livré AVANT [SKILL-153](specs/skill-153.md).** Un chaînage qui
tourne sans surveillance sur un dispositif dont la reprise est improvisée transforme une
gêne en abandon silencieux.

**Pistes, à vérifier avant de prescrire — aucune n'a été ouverte.**

- **Le repli est-il légitime ?** C'est la question que le candidat laisse ouverte, et
  c'est la première à trancher — pas la forme du code. Le § Problème donne les deux
  plateaux (ce qui est préservé, ce qui est perdu) et 3 cycles de constat. ⛔ Ne pas
  écrire de portée avant d'avoir tranché **oui** ou **non** : si c'est non, le ticket
  livre un STOP propre (worktree démonté ? statut redescendu ? findings sauvegardés où ?)
  plutôt qu'un repli.
- **Le détecteur doit reconnaître les DEUX formes** (refus annoncé · absence de
  l'inventaire). ⛔ Un garde écrit sur le message d'erreur seul rate la forme 2, qui est
  celle des deux cycles `deep`.
- ⚠️ **Il existe un candidat voisin à ne pas confondre** :
  `candidate-reprise-agent-refusee-transitoirement`, où le **même** verbe échouait puis
  passait **à l'identique**. Un repli déclenché sur un échec transitoire consommerait un
  agent neuf pour rien. Le distinguo transitoire / dur fait partie du ticket.
- **Où vit le repli ?** `commands/sdd-run-ticket.md` Étape 6.5 porte le bloc
  `<!-- APPEL:impl-fix -->`, qui est déjà le prompt d'un correcteur **neuf**. ⚠️ Vérifier
  si le repli n'est pas simplement « rejouer ce bloc » — auquel cas le ticket est bien
  plus petit qu'il n'en a l'air. Le bloc porte une liste de substitutions déclarée
  **FERMÉE** : l'ouvrir en ajouterait une.
- ⛔ **Ne pas toucher au suffixe `(correction)` de la `description`** : il marque le
  lancement pour la mesure de l'Étape 6.8 (SKILL-112), et une description « parlante »
  rendrait le cycle non attribué.

**Ce que ce ticket ne doit pas faire** : rétablir `SendMessage`. Sa disponibilité est une
propriété du harnais, pas de ce dépôt — elle se **constate**, elle ne se répare pas ici.
