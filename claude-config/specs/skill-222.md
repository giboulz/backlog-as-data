---
id: SKILL-222
title: /marque : produire le niveau marque d'un projet (positionnement, voix, actifs distinctifs)
type: ticket
status: parked
priority: could
---

# SKILL-222

> Ouvert le 2026-11-01 en `parked`, à la demande de l'utilisateur, depuis la
> session « ◆ SUIVI — marque Fetch » (whereismycard). Il garde la trace de **tout**
> ce qu'a produit cette session — recherche, process, résultats — pour qu'un futur
> `/marque` parte d'une expérience réelle, pas d'une page blanche. Pendant de
> [[SKILL-220]], qui apprend à `/axes-site` et `/refonte-ecran` à **lire** un
> niveau marque ; ce ticket-ci le **produirait**.

## Problème

Aucun skill ne produit l'**image de marque** d'un projet : positionnement,
personnalité, voix, nom, actifs distinctifs. `/axes-site` pose les axes de
l'interface à partir des pages, `/refonte-ecran` refond un écran ; ni l'un ni
l'autre ne dit *ce que le projet est*. Sur whereismycard, la charte s'était faite
« de façon organique » (mot de l'utilisateur) : le système visuel était maîtrisé
(tokens, trois règles d'interface, garde-fous), la couche marque n'était écrite
nulle part. Il a fallu une session entière, menée à la main, pour la poser.

## Décision — pourquoi `parked`

- **Une seule occurrence.** La méthode n'a servi qu'une fois. Le seuil de
  `/reflect` (promotion à n ≥ 2) vaut ici aussi : un skill écrit après un seul
  usage fige les hasards de cette session (ordre des questions, options de ton
  taillées pour Fetch).
- **Les autres projets de l'utilisateur ne sont pas des marques** (contrainte n°1
  de SKILL-220) : pas de second usage en vue.
- **Le récurrent n'a pas besoin d'un skill.** Ce qui revient, c'est la **dérive**
  (vouvoiement, couleur en dur, variante du nom, image de partage hors charte) :
  elle se garde mieux par des tests dans le dépôt du projet (voir § Résultats,
  tickets CHARTE) que par un skill à penser à lancer.

**Sortir du parking quand** : un deuxième projet veut sa marque, ou l'utilisateur
veut un **audit de marque récurrent** (sur le modèle de `/audit-seo`). Alors,
maturer à partir de ce ticket **et** de la seconde expérience.

---

## Recherche (2026-11-01)

Question de l'utilisateur : « C'est quoi une bonne charte graphique ? Pourquoi le
faire ? À quoi ça doit répondre ? Les risques de ne pas maîtriser son image ?
Pourquoi les sites changent d'empreinte graphique, résultats, bénéfices,
manques, exemples concrets ? » Recherche web (`WebSearch`), constats résumés,
fiabilité dite.

### Ce qu'est une bonne charte

- Deux couches à ne pas confondre : la **charte de marque** (qui on est :
  positionnement, logo, couleurs signature, typo, voix, imagerie) et le
  **design system** (comment on construit : tokens, composants, états).
- Traits communs des bonnes chartes : vivantes et consultables (pas un PDF figé),
  la **voix** en plus du visuel (Atlassian, Mailchimp, Slack), rangées par tâche,
  exemples « à ne pas faire », accessibilité intégrée (Shopify Polaris, GOV.UK),
  des règles pour l'essentiel et de la liberté pour le reste.
  Sources : [Lingo](https://www.lingoapp.com/blog/best-brand-guidelines),
  [Frontify](https://www.frontify.com/en/guide/brand-guidelines-examples) —
  sources éditeurs, biaisées vers leurs outils.

### Pourquoi en avoir une

- **Actifs distinctifs** (Jenni Romaniuk, Ehrenberg-Bass, *Building Distinctive
  Brand Assets*, 2018) : un actif sert s'il est **connu** (fame) et **propre à la
  marque** (uniqueness) ; il ne devient connu que tenu longtemps. La constance
  compte plus que l'esthétique. Source secondaire :
  [Marketing Architects](https://www.marketingarchitects.com/blog/v41-n3-your-brand-assets-may-be-working-against-you).
- **Premier coup d'œil** : Lindgaard et al. (Carleton, *Behaviour and Information
  Technology*, 2006) — l'attrait visuel d'une page se juge en **50 ms**, et
  l'impression déteint sur la crédibilité perçue (effet de halo).
  [websiteoptimization.com](https://websiteoptimization.com/speed/tweak/blink/).
  Stanford Web Credibility : ≈ 46 % citent le design pour juger la fiabilité.
- **Chiffre à NE PAS citer comme preuve** : « +23 % à +33 % de revenus par la
  constance » (Lucidpress/Demand Metric, 2016 et 2019) — auto-évaluation de
  marketeurs, corrélation, pas mesure.
  [Demand Metric](https://demandmetric.com/content/impact-brand-consistency).

### Risques de ne pas maîtriser son image

Paraître amateur ; ne pas être reconnu (rien ne s'accumule en mémoire) ; se fondre
dans la masse — le **« blanding »**, la vague de logos sans-serif tous pareils
(Burberry, Balmain, YSL vers 2018), avec en prime une protection de marque plus
faible ([D&AD](https://www.dandad.org/insights/features/beyond-sans-serif-how-type-can-move-blanding-awards-insights),
[The Fashion Law](https://www.thefashionlaw.com/blanding-what-is-it-how-did-we-get-here-and-what-does-it-mean-going-forward/)) ;
dérive au fil des contributions.

### Refontes : exemples concrets

| Cas | Ce qui s'est passé | Leçon |
|---|---|---|
| Mailchimp 2018 (Collins) | jaune Cavendish en ancre unique, Freddie gardé et modernisé, logo script abandonné ([Creative Review](https://www.creativereview.co.uk/mailchimp-rebrand-by-collins/)) | garder le repère, le renforcer ; aucune mesure d'impact publique |
| Duolingo 2019 (Johnson Banks) | police maison dérivée du hibou, voix écrite, mascotte plus expressive ([Design Week](https://www.designweek.co.uk/duolingo-rebrand-avoids-silicon-valley-tropes-and-reflects-companys-quirky-personality/)) | le personnage devient l'actif central ; pas de chiffre isolé |
| Airbnb 2014 (Bélo) | moqué au lancement, tenu, iconique dix ans après ([Creative Review](https://www.creativereview.co.uk/the-airbnb-rebrand-10-years-on/)) | tenir dans la durée |
| Gap 2010 | nouveau logo retiré en ≈ une semaine ([ConsumerGoods](https://consumergoods.com/rebranding-gone-wrong-gap-keeps-old-logo)) | jeter un repère adopté coûte |
| Tropicana 2009 | emballage sans l'orange et la paille, ≈ −20 % de ventes en deux mois, retour à l'ancien ([Sessions](https://www.sessions.edu/notes-on-design/5-controversial-logo-redesigns/)) | idem |
| Jaguar 2024 | film sans voiture, marque écrite « sans vie » ; ventes 61 661 (2022) → 33 320 (2024), part de la refonte contestée ([Design Week](https://www.designweek.co.uk/the-jaguar-rebrand-one-year-on/)) | ne pas lâcher ce que le public reconnaît |
| Cracker Barrel 2025 | logo retiré en ≈ une semaine, action −7 à −12 % sur la journée, fréquentation ≈ −8 % après le retour ([Yahoo Finance](https://finance.yahoo.com/news/cracker-barrel-stock-drops-chain-160934195.html)) | idem |

**Leçon commune** : les échecs jettent les actifs distinctifs que le public avait
adoptés ; les réussites gardent un repère et le renforcent, ou tiennent dans la durée.

### Concurrents (constat du 2026-11-01, spécifique Fetch mais méthode générique)

Relevé par `curl` des `<meta theme-color>`, `og:description` et `<link rel=icon>`,
puis ouverture des icônes dans le navigateur intégré : Moxfield (dragon + gemme,
violet et rose sur blanc, « modern mtg deck builder »), Archidekt (trois
hexagones gris et orange `#fa890d`), EDHREC (bâtiment blanc sur noir), Scryfall
(sphère striée, dégradé violet → sarcelle), ManaForge (violet `#7c3aed`,
« AI-powered »). Tous en sans-serif, tous « modernes » ; aucun ne dit « je ».

---

## Process suivi (la méthode à rejouer)

1. **Recherche** (§ ci-dessus) — pour que l'utilisateur décide en connaissance.
2. **Inventaire automatique des points de contact**, sans rien demander :
   - couleurs : `git grep` des hex en dur hors tokens, conversion hex → OKLCH
     (script `node` inline) pour comparer aux tokens ;
   - logo, favicon, icônes PWA, `manifest`, `themeColor` ;
   - images de partage (Open Graph) : couleurs, police, **langue** du texte ;
   - e-mails ;
   - **variantes du nom** (`git grep "Fetch MTG\|Fetch-MTG\|WhereIsMyCard"`) ;
   - **promesse** selon le support (OG, pied de page, landing, description SEO,
     manifest) ;
   - **voix** : échantillon d'états vides, erreurs, toasts dans `messages/*.json`,
     comptage du vouvoiement ;
   - concurrents (§ Recherche).
3. **Fondations, en discussion (pas en QCM)** :
   - **positionnement** : « si le produit ne devait dire qu'une chose » ;
   - **ton** : expliquer voix vs ton et les curseurs (Nielsen Norman : sérieux ↔
     drôle, formel ↔ familier, respectueux ↔ irrévérencieux, enthousiaste ↔
     factuel), puis **4 options montrées sur les mêmes 3 moments** (deck vide,
     erreur, statut) — l'utilisateur choisit sur des phrases, pas sur des adjectifs ;
   - **personnalité** : 3 adjectifs + « ce qu'on n'est pas » ;
   - **nom** : descripteur (« MTG ») vs nom.
4. **Actifs distinctifs, sur maquettes** (`design-preview/`, jamais un Artifact) :
   - grille de critères : **unique** (vs concurrents), **cohérent** (avec la
     personnalité), **tenable** (thème clair/sombre, 16 px, contraste AA calculé),
     **coût** du changement, **un seul repère** ;
   - contrainte propre au domaine découverte en route : **hors des couleurs de mana**
     (un accent bleu/rouge/vert se lit comme une identité de deck) ;
   - planche 1 : options d'ensemble (cuivre partout / or partout / deux rôles) ;
   - planche 2 : variantes de l'accent retenu, avec onglets concurrents et couleurs
     de sens voisines ;
   - planche favicon : pistes aux tailles réelles (16, 32, 64, iOS, Android
     maskable avec zone sûre, écran d'accueil) ;
   - **références de motifs** (illustrations Scryfall des tuteurs) pour traduire un
     mot (« tutor ») en geste puis en silhouette originale — jamais de reprise de
     dessin WotC.
5. **Écriture du socle** : une règle `.claude/rules/marque.md` (positionnement,
   personnalité, voix, nom, actifs, « écarts constatés » datés avec leur commande
   de constat), liée depuis la règle du site et le `CLAUDE.md` du projet.
6. **Écarts → tickets**, puis un **plan `/suivi`** pour les piloter.

**Ce qui a coûté / appris en route** (pour le futur skill) :
- J'ai d'abord affirmé « l'or passe mal sur fond clair » ; le calcul a montré
  4,5:1 — le défaut réel est que l'or **n'a plus l'air doré** en clair. → calculer
  avant d'affirmer.
- Ma maquette d'onglets utilisait la `theme-color` des concurrents, pas leur
  icône : faux. → ouvrir les vraies icônes.
- « Texture patinée » : nommée dans le système, **absente du code**. → un actif
  se constate, il ne se déduit pas d'un nom.
- L'utilisateur a corrigé un « pas d'humour » en « un peu blagueur » : le dosage
  de l'humour est une **question à poser**, pas un défaut.
- La piste G (carte marque-page) était mauvaise en silhouette ; seule la maquette
  l'a montré. → toujours montrer, jamais décrire (`feedback_ux_montrer_pas_decrire`).

---

## Résultats (whereismycard, 2026-11-01)

**Décisions de l'utilisateur**
- **Positionnement** : « Fetch, c'est savoir où est chaque carte pour monter le deck
  que tu joues ce soir, et garder la main sur l'évolution de tes decks. »
- **Personnalité** : sérieux, direct, accompagnant, avec une pointe d'humour de
  joueur ; pas clownesque, pas vendeur, pas professoral, pas froid.
- **Voix** : le fait d'abord, l'explication ensuite ; jargon Magic assumé, jargon
  du produit expliqué une fois ; honnête (« estimés, pas assénés ») ; tutoiement ;
  humour seulement hors enjeu, jamais en première phrase, puisé dans la culture
  Magic.
- **Nom** : « Fetch » ; « Fetch MTG » seulement là où le contexte manque (SEO,
  données structurées, images de partage, User-Agent, domaine).
- **Actifs** : cuivre actuel (`--copper`) avec le vert-de-gris ; serif Newsreader ;
  logo « carte tirée » (pile + carte cuivre inclinée, variante maskable à 72 %) ;
  la voix. Écartés : or, deux rôles, cuivre rouge, laiton, monochrome ivoire ;
  favicons A, B, C, D, E, G.
- **Image de partage d'un deck** : carte entière en JPEG (décision pour IMGHOST-09).

**Fichiers produits (dépôt whereismycard)**
- `.claude/rules/marque.md` — le socle ; liens depuis `.claude/rules/site.md` et
  `CLAUDE.md`.
- `design-preview/marque-actifs-cuivre-or.html` — planches cuivre/or et 4 accents.
- `design-preview/marque-favicon-pistes.html` — 7 pistes de favicon.
- `design-preview/marque-tutors-references.html` — 85 illustrations de 16 tuteurs.

**Tickets ouverts (whereismycard)** : CHARTE-04 (logo — livré), SEO-91 (titre SEO
de l'accueil — livré), SEO-92 (images de partage en 404 — livré), CHARTE-05
(images de partage à la marque), CHARTE-06 (textes d'interface au ton). Plan
`/suivi` « marque Fetch ».

**Tickets ouverts (claude-config)** : SKILL-220 (lire un niveau marque) et
celui-ci.

---

## Forme envisagée (à confirmer au dégel)

- Skill **global et générique**, comme `/axes-site` et `/refonte-ecran` : aucun
  fait projet en dur, whereismycard seulement comme exemple.
- **Deux modes** : `init` (le process ci-dessus, de l'inventaire au socle et aux
  tickets) ; `--audit` (rejoue l'inventaire contre le socle existant et liste les
  dérives — le mode récurrent).
- Le livrable est le **niveau marque** que SKILL-220 apprend à lire : même
  emplacement, même format — à aligner sur la décision de SKILL-220 (§ Questions
  ouvertes, point 1, détection du niveau).

### Questions ouvertes (dégel)

1. Les étapes génériques vs propres au domaine (la contrainte « hors couleurs de
   mana » est spécifique à Magic : comment le skill fait-il découvrir la sienne ?).
2. L'inventaire automatique : scripts outillés (`tools/marque/…`) ou consignes ?
3. Planches de maquettes : gabarits fixes, ou générées au cas par cas ?
4. `--audit` : relecteurs vierges (test à l'aveugle « trois mots », cf. SKILL-220)
   en plus des greps ?

## Portée

_(à maturer au dégel)_

## Hors-scope

- Toute garde mécanique de marque **dans un projet** (tests anti-vouvoiement,
  couleurs en dur, variantes du nom) : elle relève du projet (whereismycard :
  CHARTE-05, CHARTE-06).
- La lecture du niveau marque par `/axes-site` et `/refonte-ecran` : SKILL-220.

## Tests

_(à remplir)_

## Vérification

_(à remplir)_
