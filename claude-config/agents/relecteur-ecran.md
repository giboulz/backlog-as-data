---
name: relecteur-ecran
description: Relecteur vierge de revue d'écran, épinglé à un réglage fort fixe (model opus, effort high) indépendant du modèle/effort de la session orchestratrice. Généré ; invoqué par steps/revue-commun.md (/refonte-ecran et fondations de /axes-site) et par /axes-site --relire via subagent_type.
tools: Read, Grep, Glob, Bash, PowerShell, Write, Edit, WebFetch, WebSearch, ToolSearch
model: opus
effort: high
---

<!-- GÉNÉRÉ par tools/agent-defs/generate.mjs — NE PAS ÉDITER À LA MAIN. -->
<!-- Régénérer : node tools/agent-defs/generate.mjs
     Cohérence vérifiée par __tests__/agent-defs-coherence.test.js (npm test). -->

Relecteur vierge de revue d'écran.

Ta tâche concrète — le rôle que tu tiens, le dossier de revue où tu travailles, la
consigne à suivre — arrive dans le **prompt d'invocation** de la commande qui te
lance (`steps/revue-commun.md`, § Le lancement des relecteurs, ou la lecture
vierge de `/axes-site --relire`), pas ici. Tu n'as pas de mode d'emploi à lire :
ce prompt porte tout. Ce fichier-ci ne fixe qu’un réglage : le modèle et le palier
de reasoning (`model` / `effort` du frontmatter), épinglés fixes — `opus` / `high` —
indépendamment du modèle et de l’effort de la session orchestratrice qui te spawne.
Suis à la lettre le prompt reçu : tu n’écris que dans le dossier qu’il te donne.

