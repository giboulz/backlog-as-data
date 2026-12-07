---
id: SKILL-192
title: /sdd-run-lot : contrôle des specs non suivies en un seul git ls-files (la boucle par ticket dépasse 120 s)
type: ticket
status: shipped
priority: should
exec:
  model: sonnet
  effort: medium
  review: light
  matured: 2026-10-23
---

# SKILL-192

## Problème

`commands/sdd-run-lot.md`, § Étape 2, point 2 (« Spec référencée non
suivie ») prescrit cette commande :

```bash
cd "<RACINE_DEPOT>" && node -e "for (const t of require('./backlog.json').tickets) console.log(t.file)" | while read -r f; do git ls-files --error-unmatch -- "$f" >/dev/null 2>&1 || echo "$f"; done
```

Elle lance **un processus `git` par ticket** du backlog. Sur whereismycard
(1 328 tickets le 2026-10-23, moyen :
`node -e "console.log(require('./backlog.json').tickets.length)"`), sous
Windows et Git Bash, chaque lancement coûte de l'ordre de 100 ms. La commande
dépasse donc le délai de 120 s de l'outil Bash et part en arrière-plan. Le
commit de maturation, chaîné derrière dans le même appel, attend avec elle, et
la passe est coupée en deux tours.

Constaté **9 fois** : candidat global
`memory/candidates/candidate-sdd-run-lot-controle-specs-non-suivies-lent.md`
(n=8, du 2026-10-18 au 2026-10-23), plus le lot DECK-PAGE-143 du 2026-10-23.
Le contournement a marché à chaque fois, en moins d'une seconde : un seul
`git ls-files`, comparé en mémoire aux `t.file` de `backlog.json`.

Pistes, à trancher à la maturation :
- remplacer la commande du skill par une seule invocation (`git ls-files`
  de `specs/`, puis comparaison dans le même `node -e`) ;
- ou un verbe dédié du CLI backlog (dépôt `backlog-cli`), que le skill
  appelle.

## Décision

**D1 — Première piste : la commande du skill devient une seule invocation de
`git`.** Un `git ls-files -z` sur tout l'index, lu par un `node -e` qui compare
en mémoire à chaque `t.file` de `backlog.json` et imprime ceux qui manquent :

```bash
cd "<RACINE_DEPOT>" && git ls-files -z | node -e "const s=new Set(require('fs').readFileSync(0,'utf8').split(String.fromCharCode(0)));for(const t of require('./backlog.json').tickets)if(!s.has(t.file))console.log(t.file)"
```

Mesuré à la maturation (2026-10-23), sur `D:/whereismycard` (1 328 tickets) :
0,16 s, sortie vide, exit 0. Moyen : la commande ci-dessus préfixée de `time`,
depuis cette racine. Même mesure dans `$HOME/.claude` : elle rend
`specs/skill-192.md`, alors non suivie, comme la boucle l'aurait rendu.

La seconde piste, un verbe du CLI backlog, est écartée : elle ajouterait une
livraison dans le dépôt `backlog-cli`, puis une réinstallation du bundle, pour
un contrôle d'une ligne.

**D2 — `-z`, et pas la sortie ligne à ligne.** Sans `-z`, git met entre
guillemets et échappe les chemins non ASCII (`core.quotepath`, actif par
défaut). Ces chemins ne seraient alors jamais égaux à `t.file`, et un faux
« non suivi » arrêterait la passe. Ce n'est pas théorique : sur
`D:/whereismycard`, `git ls-files | grep -c '"'` rend 10 chemins entre
guillemets. Le séparateur NUL s'écrit `String.fromCharCode(0)`, sans
antislash : un antislash dans un `node -e` entre guillemets doubles est un
piège de shell déjà rencontré.

**D3 — Même sémantique que la boucle.** `git ls-files` sans argument liste
l'index, comme `--error-unmatch` le consultait : un fichier indexé mais absent
du disque reste « suivi », dans les deux versions. La sortie reste une ligne par
spec non suivie, et la prose du point 2 est inchangée.

## Portée

1. `commands/sdd-run-lot.md`, § Étape 2, point 2 : la ligne de commande du bloc
   `bash` est remplacée par celle de D1, au caractère près. Une ligne remplace
   une ligne : aucune autre ligne du fichier ne se décale. La prose qui entoure
   le bloc ne change pas.
2. `__tests__/sdd-run-lot-coherence.test.js` : un nouveau cas `L26`, décrit
   au § Tests. C'est le fichier de test existant de ce skill, nommé d'après son
   sujet.

Constat du contrôle 1 de la méthode : `grep -rn "error-unmatch"` dans
`$HOME/.claude`, hors `projects/` et `file-history/`, ne trouve que deux
porteurs, `commands/sdd-run-lot.md:196` et `specs/skill-153.md:132`. Ce
second est une spec livrée, donc un compte rendu daté (§ Hors-scope). Aucun
test ne vérifie aujourd'hui la commande du point 2 :
`grep -n "ls-files" __tests__/sdd-run-lot-coherence.test.js` ne rend rien.

## Hors-scope

- Un verbe du CLI backlog dans `backlog-cli` (D1).
- `specs/skill-153.md` : spec livrée. Elle garde la mention de
  `--error-unmatch` comme trace de son arbitrage.
- Les autres lectures de `backlog.json').tickets` dans `commands/`
  (`deploy.md`, `send.md`, `sdd-run-ticket.md`). Chacune cherche un seul id en
  un seul processus, sans boucle `git` par ticket.
- Un ticket du backlog sans champ `file` : la nouvelle commande imprime
  `undefined`, la boucle imprimait une ligne vide. Les deux signalent donc ce
  ticket. Constat : aucun ticket sans `file` sur `D:/whereismycard`, mesuré par
  `node -e "console.log(require('./backlog.json').tickets.filter(t=>!t.file).length)"`
  (rend 0).

## Tests

Dans `__tests__/sdd-run-lot-coherence.test.js`, un `it` `L26` à deux volets :

- **(a) La forme.** Le bloc `bash` du point 2 de la § Étape 2 contient
  `git ls-files -z`. Il ne contient ni `while read` ni `--error-unmatch`. Le
  bloc s'extrait par la § Étape 2 (helpers `extractSection` déjà importés), pas
  par un numéro de ligne.
- **(b) Le comportement.** Le test crée un dépôt git temporaire (`git init`
  dans un dossier de `os.tmpdir()`, nettoyé à la fin). Il y met un
  `backlog.json` à trois tickets :
  - `specs/a.md`, indexé par `git add` ;
  - `specs/é.md`, non ASCII, indexé lui aussi. C'est le cas que D2 protège ;
  - `specs/b.md`, présent sur le disque mais pas indexé.

  Le test extrait la commande du bloc, remplace `<RACINE_DEPOT>` par le dossier
  temporaire, et la lance par `bash`. La sortie doit valoir exactement
  `specs/b.md`. Pas de commit nécessaire : `ls-files` lit l'index.
  Disponibilité de `bash` : même sonde que
  `__tests__/commands-shape-coherence.test.js` (`spawnSync('bash', ['-n'], …)`),
  et même conduite que ce test quand la sonde échoue.

Mutations-témoins :

- remettre l'ancienne boucle dans le skill → (a) rouge ;
- retirer `-z` de la commande → (b) rouge, `specs/é.md` sort comme faux non
  suivi.

## Vérification

1. Dans le worktree de l'implémenteur, `npm install` d'abord : les
   worktrees de `claude-config` vivent hors de son arborescence, et
   `node_modules/` y est gitignoré. Puis `npm test`, suite complète, verte.
2. Les deux mutations-témoins du § Tests, rejouées puis restaurées.
3. La commande livrée, lancée depuis `D:/whereismycard`, rend en moins d'une
   seconde (moyen : `time`, comme en D1).
