# Genealog7 – site statique (Eleventy)

Publie les données saisies dans l'application MVC (dossier parent : ce dossier s'appelle `eleventy`).

```
Application MVC (local, SQLite)  --Exporter vers Eleventy-->  src/_data/mariages/<commune>.json
                                                              src/_data/naissances/<commune>.json
                                                                        |
                                                              npm run build  -->  _site/  -->  hébergement
```

## Mettre à jour les données

1. Dans l'application MVC : **Communes → Mariages → « Exporter vers Eleventy »**
   (écrit `src/_data/mariages/<commune>.json`, dossier réglable via `Eleventy:DossierMariages` dans `appsettings.json`).
   **Naissances** : bouton « Exporter vers Eleventy » de `/Naissances/Index/<commune>` (ou « Tout exporter »), dans `src/_data/naissances/`
   (`Eleventy:DossierNaissances`). Seuls les registres **complets** et de **plus de 50 ans** sont écrits : jusqu'au registre 1975 en 2026,
   1976 en 2027, etc. (`ExportEleventy.DerniereAnneeNaissances` = année du jour − 51). Jusqu'à 100 ans, les **notes ne sont pas exportées**
   (filiation, « jumeau »… : données personnelles) et les actes aux notes « !! » sont écartés ; les notes partent à partir du registre
   1925 en 2026, 1926 en 2027, etc. (`ExportEleventy.DerniereAnneeNotesNaissances` = année du jour − 101). Les filtres sont dans
   l'application, jamais dans le site : le dépôt est public et son historique définitif. **Penser à réexporter le 1er janvier.**
2. Ici : `npm run build` (ou `npm run serve` pour prévisualiser sur http://localhost:8080), puis commiter et pousser : l'Action GitHub publie le site.

## Pages

| URL | Source |
|---|---|
| `/` | `src/index.njk` |
| `/<commune>/mariages/` | `src/mariages.njk` : une page par fichier JSON de `src/_data/mariages/` |
| `/<commune>/naissances/` | `src/naissances.njk` : une page par fichier JSON de `src/_data/naissances/` ; sous-menu Mariages \| Naissances (`src/_includes/onglets.njk`) quand la commune a les deux |
| `/recherche/` | `src/recherche.njk` + `src/js/recherche-page.js` : recherche dans toutes les communes (voir ci-dessous) |
| `/recherche/index.json` | `src/recherche-index.njk` : index des personnes (mariages, divorces, naissances), chargé par la page de recherche |
| `/blog/` | `src/blog/index.njk` : liste des articles (collection `blog`) |
| `/blog/<article>/` | un fichier `src/blog/<article>.njk` avec `tags: blog`, `titreArticle`, `date` (texte « AAAA-MM-JJ »), `resume` |

Ajouter une commune = exporter son JSON : la page `/<slug>/mariages/` apparaît toute seule
et la page d'accueil la liste automatiquement.

## Format du JSON des naissances

`{ commune: {id, nom, slug}, misAJourLe, registres: [ {annee, complet, url, notes, modifieLe, naissances: [ {acte, scan, date, sexe, nom, prenoms, notes} ]} ] }`

* `sexe` : `M` ou `F` (affiché « Garçon » / « Fille »). Tous les registres exportés sont complets ; un registre complet sans naissance est listé dans « années sans naissance ».
* Calculs : `lib/naissances.js` (`analyserNaissances`, `miseAJourGlobale`) ; le graphique décennal est celui des mariages (`graphiqueDecennal(…, { cle: "naissances", mot: "naissance" })`). Le graphique ignore les actes dont les notes contiennent « !! » (rectifications) ; une naissance datée de plus d'un an d'écart avec son registre est comptée sur son année de naissance si ce registre est publié (`anneeGraphique`), sinon pas du tout.
* Tant qu'aucun fichier n'existe, `eleventy.config.js` fournit un objet vide (`addGlobalData("naissances", {})`) : le build ne plante pas.
* Les naissances sont dans la recherche générale (voir plus bas).

## Blog

Les articles sont des analyses des données, rédigées à la main. Le premier, `/blog/quand-se-marie-t-on/`, porte sur les
mariages de 1803 à 1932 (Saint-Andéol et Le Chambon réunis, actes « !! » exclus). Ses chiffres sont figés dans
`src/_data/analyses/saisons-mariages-20261227.json` (un fichier par étude, daté du jour où les chiffres ont été arrêtés) :
ils ne se mettent **pas** à jour avec l'export des mariages. Pour les actualiser, après un export :
`node scripts/calculer-saisons.mjs AAAA-MM-JJ`, puis faire pointer `src/_data/saisons.js` et `test/graphiques.test.js`
sur le nouveau fichier et relire le texte de l'article.

* `lib/graphiques.js` : graphiques SVG sans bibliothèque (colonnes, courbes, semaines, grilles), couleurs par classes CSS (`.g-serie-0`…).
* `lib/saisons.js` : assemble graphiques, légendes et nombres du texte ; `src/_data/saisons.js` l'expose au gabarit (`saisons`).
* Pour un nouvel article : un fichier `.njk` dans `src/blog/` ; il apparaît tout seul dans la liste.

## Publication (GitHub Pages)

`.github/workflows/pages.yml` : à chaque push sur `main`, GitHub installe Node, lance `npm ci`, `npm test`
et `npx eleventy`, puis publie `_site`. À régler une fois : *Settings → Pages → Source = GitHub Actions*.
Le dépôt prévu est `genealog7.github.io` (organisation `genealog7`) : le site est à la racine, sans préfixe de chemin.
Tant que le site n'est pas annoncé, `<meta name="robots" content="noindex">` reste dans `src/_includes/layout.njk`.

## Format du JSON

`{ commune: {id, nom, slug}, misAJourLe, registres: [ {annee, complet, url, notes, modifieLe, mariages: [ {acte, scan, date, nom1, prenoms1, nom2, prenoms2, notes} ]} ] }`

* `complet = false` → mariages marqués « à vérifier » sur le site.
* Registre `complet` sans aucun mariage → listé dans « années sans mariage » (avec sa note).

## Recherche générale (`/recherche/`)

Tout se passe dans le navigateur : la page charge `recherche/index.json` (généré au build par `lib/index-recherche.js`)
et `lib/recherche.js` (recopié en `js/recherche.js`) fait les calculs. Pas de serveur.

**Une ligne par personne et par acte** (depuis le 20/12/2026) : un mariage ou un divorce donne deux lignes (l'époux « avec » l'épouse, et l'inverse), une naissance une ligne
(les notes, qui portent la filiation, sont affichées telles quelles). Format de l'index : `lignes: [[commune, annee, acte, date, type, nom, prenoms, avec, notes, lienActe, complet], …]`,
`type` = `M` mariage, `D` divorce (notes « !! Divorce »), `N` naissance. Les lignes d'une même personne **ne sont pas reliées** : ce sont des correspondances de noms
(deux homonymes d'une même commune ne se distinguent pas). Ajouter un type d'acte (décès, matricule) = ajouter ses lignes dans `lib/index-recherche.js` et son libellé dans `TYPES` (`lib/recherche.js`).

* **Types d'actes** : une case par registre (Mariages, Naissances), construites d'après l'index ; les divorces, transcrits dans les registres des mariages, sont cherchés avec eux (la colonne Type les distingue). Adresse `ty=M` ou `ty=N` quand tout n'est pas coché.
* **Ordre** : par nom (les graphies voisines DUPOND / DUPONT côte à côte), puis prénoms, puis date : la naissance et le mariage d'un même nom se suivent. Les colonnes restent triables.
* Le conjoint n'est pas cherché (pas de recherche « marié avec ») : il est seulement lisible dans la colonne Détail.

* **Nom** : identique (accents, casse et apostrophes ignorés), **même prononciation** (LAFOND → LAFONT, LAFFONT ;
  FRAISSE → FRAYSSE), et, en pastilles **non cochées** à cocher à la main (ou toutes d'office avec la case « Cocher d'office les noms proches »), les noms à **une lettre d'écart** (FAURE / FAVRE ; u/v, u/n, c/e, l/t... comptent
  pour une demi-faute, ce sont les confusions de lecture des vieux actes). Chaque nom trouvé est une pastille cochable. La particule d'un nom est facultative (`ABRIGEON` trouve `D'ABRIGEON`, `ABRIGEON (D')` et `DABRIGEON`).
* **Jokers** : `*` (suite de lettres) et `?` (une lettre) : `DUP*`, `*OND`, `SOU*AND`, `FA?RE`. Avec un joker, pas de flou.
* **Prénom** : même moteur, séparé du nom, mais la fin des mots compte (JEAN ≠ JEANNE, ANNE ≠ ANAÏS ; HENRY = HENRI, FANNY = FANY) ; si les deux sont saisis, le prénom doit être celui de la personne qui porte le nom (jamais celui de son conjoint).
* `src/_data/equivalences.json` : `noms` = variantes que la phonétique ne relie pas (ex. BRUGIERE / BRUYERE),
  `separes` = noms à ne jamais mélanger,
  `prenoms` = écritures d'un même prénom (ex. `["MARIANNE", "MARIANE", "MARIE ANNE"]` : chercher `Marianne` trouve Marianne et Marie Anne, dans cet ordre dans les actes, mais pas Anne Marie ;
  chercher `Marie Anne` ou `Anne Marie` trouve tout cela et, en plus, toute personne ayant ces deux prénoms dans n'importe quel ordre). Les mots se comparent exactement, sans phonétique (elle confondrait ANAÏS et ANNE) :
  lister les graphies à rapprocher. Hors de ces groupes, l'ordre et le tiret des prénoms composés sont ignorés sans rien déclarer.
* La recherche est reprise dans l'adresse (`/recherche/?q=lafond&c=dornas&de=1850`) : lien partageable.

## Divers

* `npm test` : tests des calculs (`lib/mariages.js` : décennies, années sans mariage, lien vers l'acte ; `lib/recherche.js` : phonétique, tolérance, jokers, index de personnes ; `lib/naissances.js`).
* `src/js/js-table-*.js` sont des copies de `wwwroot/js/` du projet MVC.
