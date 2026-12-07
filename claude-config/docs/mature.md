# Référence de /mature — hors du skill

Texte de référence de `commands/mature.md` : les motifs des règles de la sonde
d'origine et de profondeur, de l'Étape 4 (gate de fermeture) et du récap avant
effets de bord. Aucune passe ne l'exécute ni ne le charge — ce texte a été sorti du
skill par SKILL-174 (le skill est réinjecté à chaque passe de maturation, ce
texte-ci n'a pas à l'être). Chaque règle justifiée reste énoncée à l'impératif dans
le skill ; seul son pourquoi vit ici.

Substitutions : `<RACINE_CIBLE>` n'est pas une valeur à résoudre ici : c'est le
placeholder du skill, cité tel qu'il l'emploie.

---

## Motifs des règles — sonde, Étape 4 et récap

### Sonde d'origine et de profondeur

- **La sonde est un script livré, jamais recomposée** (M1) : recopiée à travers
  un shell, une chaîne doublement échappée y perd ses antislashs en silence. `\(`
  devient une ouverture de groupe, le motif rejette la ligne réelle, et la sonde
  rend « aucun porteur » en exit 0 : un faux négatif, c'est-à-dire une extinction
  silencieuse des gardes, non un motif trop permissif. Le motif est construit dans
  `tools/sdd/sonde-porteurs.mjs`, l'id échappé pour regex, sans jamais traverser un
  shell (SKILL-178).
- **Le motif est ancré sur la ligne entière** : porté par
  `tools/sdd/sonde-porteurs.mjs` (cas SP6 de
  `__tests__/sonde-porteurs-coherence.test.js`) — le skill ne l'énonce plus.
- **Un échec de sonde stoppe le lot** (M3) : « Sans cela les deux gardes
  s'éteindraient en silence, ce qui est précisément le mode d'échec qu'elles
  existent pour fermer. »
- **La profondeur se constate en deux sauts au plus** (M4) : « Deux sauts suffisent
  à répondre « la chaîne fait-elle trois maillons ou plus ? », et la borne rend la
  marche insensible aux cycles : »
- **La marche conserve les chemins de chaque saut** (M5) : « — sans eux, elle
  annoncerait `2+` en ne montrant que le saut 1, c'est-à-dire précisément pas le
  maillon qui fait passer de 1 à `2+`. »
- **L'id du porteur se lit dans le frontmatter** : porté par
  `tools/sdd/sonde-porteurs.mjs` (cas SP8 de
  `__tests__/sonde-porteurs-coherence.test.js`) — le skill ne l'énonce plus.
- **Le ticket du régime (d) reste « ordinaire »** (M7) : « , bien qu'il soit rédigé
  dans le même état de conviction qu'un traitant. »

### Étape 4 — Gate de fermeture

- **`--by` n'est pas le porteur** (M8) : « : lui passer le porteur par réflexe rend
  un ticket « traité par lui-même », en exit 0, et perd la seule traçabilité que ce
  marqueur existe pour porter. » — depuis BLG-19 (D4), l'outil refuse (code 1) ce
  `--by` égal au positionnel, sauf `--by-repo` ; « en exit 0 » ne vaut plus que pour
  la version d'avant le durcissement. Le motif de fond demeure : le porteur n'est pas
  le traitant.

### Récap avant effets de bord

- **Le récap s'affiche avant la première mutation** (M9) : « Elle est écrite en
  dernier parce que le lot et les arbitrages doivent être connus pour la remplir,
  mais elle »
- **Un récap tardif ne protège pas** (M10) : « : un récap affiché après coup ne
  protège de rien »
- **Bandeau et gate sont deux blocs** (M11) :
  > ⚠️ **Supersédé par SKILL-236** : la gate du § Récap a disparu — un id ambigu fait
  > échouer `resolve` à l'Étape 1 —, le bandeau reste seul ; motif conservé daté.

  « C'est la contradiction que ce § portait
  jusqu'ici qui se referme : « barrière avant la première mutation » **et** une
  question dont l'absence de réponse valait acceptation ne se satisfaisaient pas
  ensemble dans un seul tour d'agent. »
- **La fiche de mesure est une mutation** (M12) : « : listée ici pour que « la
  première mutation, quelle qu'elle soit » reste vrai même pour un effet de bord qui
  n'atterrit dans aucun des dépôts à commiter ci-dessous. »
- **La clause porte la propriété, pas l'instance** (M13) :
  > ⚠️ **Supersédé par SKILL-236** : la clause qu'il motivait (marquage et armement
  > de la gate) a quitté le § Récap avec la gate ; aucune autre ne l'illustre.

  « — l'exemple, lui, a déjà
  dû être re-choisi trois fois »
- **Marquage et armement sont indépendants** (M14) :
  > ⚠️ **Supersédé par SKILL-236** : plus aucun signal n'arme de gate au § Récap ;
  > les marqueurs `⚠️`/`⛔` du bandeau informent, sans rien armer.

  « Les deux clauses seraient
  vraies séparément et fausses ensemble. »
- **La gate dit ce qu'« oui » autorise** (M15) :
  > ⚠️ **Supersédé par SKILL-236** : la gate et sa liste « Ce qu'« oui » autorise »
  > ont disparu ; l'utilisateur relance avec `--repo` au lieu de répondre « oui ».

  « — une question sans défaut rend
  l'indétermination coûteuse, alors elle dit ce qu'elle achète »
- **Un dépôt d'ouverture se commite** (M16) : « Un dépôt ainsi ouvert et laissé sale
  perd le ticket au prochain `/sync` ou reset, et la ligne de diagnostic de
  `<RACINE_CIBLE>` citerait alors définitivement un id qui n'a jamais existé —
  exactement ce que le régime (d) sert à empêcher, et ce que le ticket traitant
  risque tout autant. »
