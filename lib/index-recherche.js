// Fabrique l'index de la recherche générale (_site/recherche/index.json) à partir des JSON
// exportés par l'application MVC. Uniquement au build (Node) : le navigateur ne charge
// que lib/recherche.js. Format décrit dans lib/recherche.js.

import { lienActe } from "./mariages.js";

export function indexRecherche(donneesParSlug, equivalences = {}) {
  const fichiers = Object.values(donneesParSlug)
    .filter((d) => d?.commune && d.registres?.length)
    .sort((a, b) => a.commune.nom.localeCompare(b.commune.nom, "fr"));

  const lignes = [];
  fichiers.forEach((d, c) => {
    for (const r of d.registres) {
      for (const m of r.mariages) {
        lignes.push([
          c, r.annee, m.acte, String(m.date).slice(0, 10),
          m.nom1, m.prenoms1, m.nom2, m.prenoms2, m.notes ?? "",
          lienActe(r.url, m.scan), r.complet ? 1 : 0,
        ]);
      }
    }
  });

  return {
    communes: fichiers.map((d) => ({ slug: d.commune.slug, nom: d.commune.nom })),
    // Le champ "_aide" du fichier d'équivalences n'est pas utile au navigateur
    equivalences: { noms: equivalences.noms ?? [], separes: equivalences.separes ?? [], prenoms: equivalences.prenoms ?? [] },
    lignes,
  };
}
