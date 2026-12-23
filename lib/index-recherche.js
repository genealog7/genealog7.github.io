// Fabrique l'index de la recherche générale (_site/recherche/index.json) à partir des JSON
// exportés par l'application MVC. Uniquement au build (Node) : le navigateur ne charge
// que lib/recherche.js. Format décrit dans lib/recherche.js.
//
// L'index est fait de PERSONNES, pas d'actes : une ligne par personne et par acte.
//   - un mariage (ou un divorce) donne deux lignes : l'époux (avec l'épouse) et l'épouse (avec l'époux) ;
//   - une naissance donne une ligne (les notes, qui contiennent la filiation, sont gardées telles quelles).
// Les lignes d'une même personne ne sont PAS reliées entre elles : ce sont des correspondances de noms.

import { estDivorce, lienActe } from "./mariages.js";

// Codes de type d'une ligne (voir TYPES dans lib/recherche.js)
export const MARIAGE = "M";
export const DIVORCE = "D";
export const NAISSANCE = "N";

const nomComplet = (prenoms, nom) => [prenoms, nom].map((s) => String(s ?? "").trim()).filter(Boolean).join(" ");

// `mariagesParSlug`, `naissancesParSlug` : un objet par type d'acte, un fichier JSON par commune dans chacun
// (celui des naissances peut être vide ou absent).
export function indexRecherche(mariagesParSlug, equivalences = {}, naissancesParSlug = {}) {
  const fichiers = (donneesParSlug) => Object.values(donneesParSlug ?? {}).filter((d) => d?.commune && d.registres?.length);
  const mariages = fichiers(mariagesParSlug);
  const naissances = fichiers(naissancesParSlug);

  // Une entrée par commune ayant au moins un acte, dans l'ordre alphabétique
  const communes = new Map();
  for (const d of [...mariages, ...naissances]) communes.set(d.commune.slug, d.commune.nom);
  const liste = [...communes].map(([slug, nom]) => ({ slug, nom })).sort((a, b) => a.nom.localeCompare(b.nom, "fr"));
  const position = new Map(liste.map((c, i) => [c.slug, i]));

  const lignes = [];
  for (const d of mariages) {
    const c = position.get(d.commune.slug);
    for (const r of d.registres) {
      for (const m of r.mariages) {
        const type = estDivorce(m) ? DIVORCE : MARIAGE;
        // La mention « !! Divorce » est déjà dans le type ; un éventuel complément reste affiché
        const notes = type === DIVORCE ? String(m.notes).trim().replace(/^!!\s*divorce[\s,;:.–-]*/i, "") : m.notes ?? "";
        const lien = lienActe(r.url, m.scan);
        const date = String(m.date).slice(0, 10);
        const complet = r.complet ? 1 : 0;
        lignes.push([c, r.annee, m.acte, date, type, m.nom1, m.prenoms1, nomComplet(m.prenoms2, m.nom2), notes, lien, complet]);
        lignes.push([c, r.annee, m.acte, date, type, m.nom2, m.prenoms2, nomComplet(m.prenoms1, m.nom1), notes, lien, complet]);
      }
    }
  }
  for (const d of naissances) {
    const c = position.get(d.commune.slug);
    for (const r of d.registres) {
      for (const n of r.naissances) {
        lignes.push([
          c, r.annee, n.acte, String(n.date).slice(0, 10), NAISSANCE, n.nom, n.prenoms, "", n.notes ?? "",
          lienActe(r.url, n.scan), r.complet ? 1 : 0,
        ]);
      }
    }
  }

  return {
    communes: liste,
    // Le champ "_aide" du fichier d'équivalences n'est pas utile au navigateur
    equivalences: { noms: equivalences.noms ?? [], separes: equivalences.separes ?? [], prenoms: equivalences.prenoms ?? [] },
    lignes,
  };
}
