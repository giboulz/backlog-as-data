## Étape 5.5 — Spawn, template figé du prompt challenger et arbitrage (dosage 1, 2 ou 3)

Ce fichier porte le corps de trois sous-sections de l'Étape 5.5 de
`commands/mature.md` : « Spawn », « Template figé du prompt challenger » et
« Arbitrage — gardé, pas perdu avec la conversation ». On le lit quand le dosage
décidé vaut **1, 2 ou 3** (plancher de profondeur compris). La Barrière, le
Dosage et la Mesure restent dans `commands/mature.md`, § Étape 5.5 : chaque
passe les exécute, y compris en cas 0.

**Substitutions déjà résolues à l'entrée de ce fichier** : `<IDS_LOT>`,
`<LENTILLE>`, `<CHEMINS_SPECS_PORTEUSES>` et `<RACINE_CIBLE>` sont définis dans
`commands/mature.md`, § Substitutions — ils ne sont pas redéfinis ici.
`<CHEMINS_SPECS>`, lui, est défini **ici** : l'ensemble des chemins absolus des
specs de tout le lot (le champ `absoluteSpecPath` du JSON de `resolve`,
§ Étape 1 de `commands/mature.md`), passé au challenger.

### Spawn

Spawner **N challengers vierges**, **dans un seul message** — jamais un par un —
avec l'outil `Agent`, `subagent_type: "general-purpose"`, **sans `isolation`**
(lecture seule, ils ne committent rien), `run_in_background: false`, **aucune**
attente de notification (comme la gate de `/sdd-run-ticket`, Étape 6.3 : c'est le
regroupement en un seul message qui porte le parallélisme, pas le drapeau de
background — voir [`specs/skill-34.md`](../specs/skill-34.md), qui a déjà arbitré ce point pour la
gate) :

```
Agent({
  subagent_type: "general-purpose",
  run_in_background: false,
  description: "challenge <IDS_LOT> (<LENTILLE>)",
  prompt: <PROMPT_TEMPLATE>
})
```

Chaque challenger ne reçoit que : les **chemins** des specs du lot, **les chemins
des specs porteuses quand le lot en a**, la racine projet et sa lentille.
Recopie le **template figé** ci-dessous, verbatim, placeholders substitués —
**rien d'autre**, à une **seule** exception près : quand le lot n'a **aucun**
porteur, la ligne `Specs porteuses` et le **point de mission 5** **ne sont pas
émis**. Un template qui nommerait un chemin vide dirait au challenger qu'un
porteur a été lu, ce qui serait faux.

⛔ **Cette condition d'émission ne se recopie PAS dans le bloc figé.** Elle
s'adresse à toi ; le bloc, lui, est recopié **verbatim** dans le prompt d'un
agent à qui l'on ne met « rien » d'étranger. Et elle n'a qu'**un** domicile —
celui-ci : trois énoncés du même prédicat divergeraient au premier amendement.

### Template figé du prompt challenger

⚠️ Ce bloc est délimité par QUATRE backticks (il contient lui-même un extrait en
trois backticks). Ne mets **rien** de la conversation dedans.

````
Tu es un challenger VIERGE d'un lot de tickets maturés. Tu n'as PAS assisté à la
conversation de maturation, et c'est délibéré : ta valeur vient de ce que tu
arrives sans avoir été convaincu. Tu ne lis QUE les fichiers de spec listés
ci-dessous et le code du projet — jamais un transcript, jamais le contexte de la
conversation.

Specs du lot (à lire en entier) : <CHEMINS_SPECS>
Specs porteuses, à lire aussi : <CHEMINS_SPECS_PORTEUSES>
Racine du projet : <RACINE_CIBLE>
Ta lentille : <LENTILLE>

Ta mission : attaquer § Portée, § Hors-scope, § Tests et § Vérification de CHAQUE
ticket du lot (plus § Symptôme, § Cause racine et § Correction attendue pour un
ticket `bug`), à travers ta lentille, plus la cohérence du lot entre ses tickets.
1. Lis chaque spec en entier, puis le code du projet réellement concerné (pas de
   supposition — va voir les fichiers cités ou impliqués).
2. Pour CHAQUE ticket, cherche le trou :
   - § Portée — couvre-t-elle le VRAI besoin, avec ses dépendances ?
   - § Hors-scope — honnête, ou un report déguisé qui reviendra mordre ?
   - § Tests — couvre-t-elle chaque fonction exportée, y compris orchestrateurs
     et scripts CLI ?
   - § Vérification — chaque commande citée est-elle rejouable telle quelle ?
   - Ticket `bug` : § Symptôme est-il constaté, pas supposé ? § Cause racine
     est-elle la vraie cause, ou un symptôme redit ? § Correction attendue
     couvre-t-elle la cause, pas seulement le symptôme ?
3. Chaque spec doit se tenir SEULE. Si une décision n'a de sens qu'avec un
   contexte que la spec ne porte pas, c'est un trou : signale-le.
4. Vérifie la cohérence ENTRE les tickets du lot : dépendances, ordre, doublons.
5. Le même invariant a-t-il déjà échoué chez le porteur, et la spec du lot
   ferme-t-elle un chemin de plus, ou le mécanisme ?

Rends des objections STRUCTURÉES, jamais une réécriture. Une ligne par objection :

```
- Ticket · Section visée · Objection (le trou, en une phrase) · Scénario (le cas concret où ça casse)
```

Si tu ne trouves rien sur une section, dis-le explicitement pour cette section —
« rien à signaler » est une information, pas un vide. Ne propose PAS de réécriture
de la spec : tu attaques, l'orchestrateur arbitre.
````

### Arbitrage — gardé, pas perdu avec la conversation

L'orchestrateur **classe** chaque objection, sous une **numérotation unique**
qu'il attribue en fusionnant les rapports de tous les challengers posés (le
template ne numérote pas ses puces, et un dosage à 2 ou 3 challengers en rend
plusieurs) — pas de re-numérotation par niveau une fois cette fusion faite —,
en **trois niveaux**, dans cet ordre :

1. **« À trancher »** — l'issue est un **choix produit** : plusieurs issues
   défendables, et la réponse change ce qui est construit ou ce que
   l'utilisateur voit. Chaque item porte les options, leur coût et la préco.
   **Aucun défaut** : une réponse qui ne le couvre pas fait reposer **ce seul
   item**, rien n'est écrit pour lui entre-temps.
2. **« À regarder »** — l'orchestrateur a une préco, mais elle fait subir un
   **coût** à l'utilisateur (confort perdu, limite assumée, report en
   hors-scope). Chaque item porte ce coût et la préco. Sans contestation, la
   préco s'applique.
3. **« Le reste »** — un trou de rédaction, de tests ou de vérification,
   **sans choix produit**. Une ligne par objection : numéro, trou, issue
   (révisée ou défendue). Sans contestation, la préco s'applique.

Dans le doute entre deux niveaux, **le niveau le plus haut l'emporte** :
sur-classer coûte une ligne de lecture, sous-classer retire une décision à
l'utilisateur.

Les items « À trancher » et « À regarder » sont écrits en termes d'**effet
visible** (produit, usage), jamais de mécanique d'implémentation. Le rendu se
clôt par une ligne **« Donc : … »** qui nomme exactement la réponse attendue,
item par item (ex. « ton choix sur le 12, et un ok/non sur le 2 »). **Sans
item « À trancher » ni « À regarder »**, cette ligne dit que les précos
s'appliquent : **aucune question** n'est posée, et la passe **enchaîne dans le
même tour**.

Pour chaque item des deux premiers niveaux, et pour chaque objection du reste
contestée :

- **objection juste** → **réviser** la section visée de la spec du ticket ;
- **objection à côté** → **défendre** (écrire la défense, pas la jeter).

Les deux issues atterrissent dans une section **`## Challenge`** appendée au corps
de la spec du ticket visé, sur le modèle de `## Escalades (D10)` : le frontmatter
reste muté exclusivement par l'outil. Chaque issue dit **qui l'a décidée** :
**tranchée par l'utilisateur**, ou **préco non contestée**. **Ne clore l'étape
que lorsque chaque objection a une issue écrite** dans `## Challenge`.

⛔ **Cette écriture est une mutation** : elle attend le **rendu du bandeau** du
**§ Récap avant effets de bord** de `commands/mature.md`, au même titre que les
appels CLI.
