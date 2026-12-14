// Données de l'article du blog « Quand se marie-t-on ? » (voir lib/saisons.js)
import { readFileSync } from "node:fs";
import { construireSaisons } from "../../lib/saisons.js";

const donnees = JSON.parse(readFileSync(new URL("./analyses/saisons-mariages-20261214.json", import.meta.url), "utf8"));

export default construireSaisons(donnees);
