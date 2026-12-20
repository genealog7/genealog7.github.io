// Calculs sur les naissances exportées par l'application MVC (src/_data/naissances/<commune>.json).
// Fonctions pures, sans dépendance : testées par test/naissances.test.js.
//
// L'export ne contient que des registres COMPLETS (saisis et relus) et de plus de 100 ans : le filtre
// est fait dans l'application (ExportEleventy.DerniereAnneeNaissances), jamais ici.

import { decennies } from "./mariages.js";

export const nbNaissancesDe = (registre) => registre.naissances.length;

// Code GEDCOM de l'application (M / F) -> libellé affiché
export const sexeLibelle = (sexe) => (sexe === "M" ? "Garçon" : sexe === "F" ? "Fille" : "");

export function analyserNaissances(donnees) {
  const registres = donnees.registres;
  const annees = registres.map((r) => r.annee);
  return {
    nbRegistres: registres.length,
    nbNaissances: registres.reduce((n, r) => n + nbNaissancesDe(r), 0),
    premiereAnnee: Math.min(...annees),
    derniereAnnee: Math.max(...annees),
    // Registre entièrement relu qui ne contient aucune naissance (la note de l'application l'explique)
    sansNaissance: registres
      .filter((r) => nbNaissancesDe(r) === 0)
      .map((r) => ({ annee: r.annee, notes: r.notes, url: /^https?:\/\//i.test(String(r.url ?? "").trim()) ? r.url.trim() : "" })),
    decennies: decennies(registres, { cle: "naissances", compter: nbNaissancesDe }),
  };
}

// Date de mise à jour la plus récente de plusieurs jeux de données (un objet par type d'acte,
// un fichier JSON par commune dans chacun). Un jeu absent (undefined) est ignoré.
export function miseAJourGlobale(jeux) {
  const dates = (Array.isArray(jeux) ? jeux : [jeux])
    .flatMap((donneesParSlug) => Object.values(donneesParSlug ?? {}))
    .map((d) => d?.misAJourLe)
    .filter(Boolean)
    .sort();
  return dates[dates.length - 1] ?? "";
}
