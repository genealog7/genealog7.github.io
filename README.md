# Genealog7 – site statique (Eleventy)

Publie les données saisies dans l'application MVC (dossier parent : ce dossier s'appelle `eleventy`).

```
Application MVC (local, SQLite)  --Exporter vers Eleventy-->  src/_data/mariages/<commune>.json
                                                                        |
                                                              npm run build  -->  _site/  -->  hébergement
```

## Mettre à jour les données

1. Dans l'application MVC : **Communes → Mariages → « Exporter vers Eleventy »**
   (écrit `src/_data/mariages/<commune>.json`, dossier réglable via `Eleventy:DossierMariages` dans `appsettings.json`).
2. Ici : `npm run build` (ou `npm run serve` pour prévisualiser sur http://localhost:8080), puis commiter et pousser : l'Action GitHub publie le site.

## Pages

| URL | Source |
|---|---|
| `/` | `src/index.njk` |
| `/<commune>/mariages/` | `src/mariages.njk` : une page par fichier JSON de `src/_data/mariages/` |

Ajouter une commune = exporter son JSON : la page `/<slug>/mariages/` apparaît toute seule
(la page d'accueil reste à compléter à la main).

## Publication (GitHub Pages)

`.github/workflows/pages.yml` : à chaque push sur `main`, GitHub installe Node, lance `npm ci`, `npm test`
et `npx eleventy`, puis publie `_site`. À régler une fois : *Settings → Pages → Source = GitHub Actions*.
Le dépôt prévu est `genealog7.github.io` (organisation `genealog7`) : le site est à la racine, sans préfixe de chemin.
Tant que le site n'est pas annoncé, `<meta name="robots" content="noindex">` reste dans `src/_includes/layout.njk`.

## Format du JSON

`{ commune: {id, nom, slug}, misAJourLe, registres: [ {annee, complet, url, notes, modifieLe, mariages: [ {acte, scan, date, nom1, prenoms1, nom2, prenoms2, notes} ]} ] }`

* `complet = false` → mariages marqués « à vérifier » sur le site.
* Registre `complet` sans aucun mariage → listé dans « années sans mariage » (avec sa note).

## Divers

* `npm test` : tests des calculs (`lib/mariages.js` : décennies, années sans mariage, lien vers l'acte).
* `src/js/js-table-*.js` sont des copies de `wwwroot/js/` du projet MVC.
