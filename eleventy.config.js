import { indexRecherche } from "./lib/index-recherche.js";
import { fr1, pct1 } from "./lib/graphiques.js";
import { aLieu, analyser, communes, dateFr, lienActe, graphiqueDecennal, nombre } from "./lib/mariages.js";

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
