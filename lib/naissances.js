// Calculs sur les naissances exportées par l'application MVC (src/_data/naissances/<commune>.json).
// Fonctions pures, sans dépendance : testées par test/naissances.test.js.
//
// L'export ne contient que des registres COMPLETS (saisis et relus) et de plus de 50 ans (sans les notes avant 100 ans) : le filtre
// est fait dans l'application (ExportEleventy.DerniereAnneeNaissances), jamais ici.

import { decennies } from "./mariages.js";

export const nbNaissancesDe = (registre) => registre.naissances.length;

// Des notes qui contiennent "!!" (à n'importe quelle place) signalent la rectification d'un ancien acte de naissance (ordonnance,
// jugement, désaveu de paternité...) : c'est un acte du registre (tableau, compteur, recherche), mais pas
// une naissance, donc on ne le compte pas dans le graphique.
export const estRectification = (n) => String(n.notes ?? "").includes("!!");

// Année sur laquelle le graphique compte une naissance, ou null s'il ne la compte pas. En général c'est
// l'année du registre. Si la date de naissance s'en écarte de plus d'un an (jugement déclaratif ou supplétif
// pour une naissance jamais déclarée), c'est l'année de naissance, à condition que son registre soit publié.
export function anneeGraphique(naissance, anneeRegistre, anneesPubliees) {
  if (estRectification(naissance)) return null;
  const annee = Number(String(naissance.date ?? "").slice(0, 4));
  if (!annee || Math.abs(annee - anneeRegistre) <= 1) return anneeRegistre;
  return anneesPubliees.has(annee) ? annee : null;
}

// Tables décennales du graphique : seules celles qui ont au moins un registre publié apparaissent.
function decenniesNaissances(registres) {
  const annees = new Set(registres.map((r) => r.annee));
  const parAnnee = new Map();
  for (const r of registres) {
    for (const n of r.naissances) {
      const annee = anneeGraphique(n, r.annee, annees);
      if (annee !== null) parAnnee.set(annee, (parAnnee.get(annee) ?? 0) + 1);
    }
  }
  const tables = decennies([...annees].map((annee) => ({ annee })), { cle: "naissances", compter: (r) => parAnnee.get(r.annee) ?? 0 });
  return tables.filter((t) => [...annees].some((a) => a >= t.debut && a <= t.fin));
}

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
    decennies: decenniesNaissances(registres),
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
