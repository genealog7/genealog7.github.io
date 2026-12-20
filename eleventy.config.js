import { indexRecherche } from "./lib/index-recherche.js";
import { fr1, pct1 } from "./lib/graphiques.js";
import { aLieu, analyser, communes, dateFr, lienActe, graphiqueDecennal, nombre } from "./lib/mariages.js";
import { analyserNaissances, miseAJourGlobale, sexeLibelle } from "./lib/naissances.js";

export default function (eleventyConfig) {
  // Fichiers recopiés tels quels dans _site/
  eleventyConfig.addPassthroughCopy({ "src/css": "css", "src/js": "js", "lib/recherche.js": "js/recherche.js" });

  // Calculs sur les données JSON exportées par l'application MVC (voir lib/mariages.js)
  eleventyConfig.addFilter("aLieu", aLieu);
  eleventyConfig.addFilter("analyser", analyser);
  eleventyConfig.addFilter("communes", communes);
  eleventyConfig.addFilter("dateFr", dateFr);
  eleventyConfig.addFilter("nombre", nombre);
  eleventyConfig.addFilter("lienActe", lienActe);
  eleventyConfig.addFilter("graphiqueDecennal", graphiqueDecennal);
  eleventyConfig.addFilter("indexRecherche", indexRecherche);
  // Naissances (données : src/_data/naissances/<commune>.json, voir lib/naissances.js)
  eleventyConfig.addFilter("analyserNaissances", analyserNaissances);
  eleventyConfig.addFilter("miseAJourGlobale", miseAJourGlobale);
  eleventyConfig.addFilter("sexeLibelle", sexeLibelle);
  // Valeur par défaut tant qu'aucun fichier src/_data/naissances/<commune>.json n'existe (rien exporté, ou rien
  // de publiable après 100 ans) : sans elle, la page des naissances fait échouer le build. Les fichiers l'emportent.
  eleventyConfig.addGlobalData("naissances", {});
  // Blog : nombres au format français (graphiques SVG : lib/graphiques.js, article : lib/saisons.js)
  eleventyConfig.addFilter("fr1", fr1);
  eleventyConfig.addFilter("pct1", pct1);

  eleventyConfig.addWatchTarget("lib/");

  return {
    dir: { input: "src", output: "_site" },
    templateFormats: ["njk", "md"],
    markdownTemplateEngine: "njk",
    htmlTemplateEngine: "njk",
  };
}
