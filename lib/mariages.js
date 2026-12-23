// Calculs sur les données exportées par l'application MVC (src/_data/mariages/<commune>.json).
// Fonctions pures, sans dépendance : testées par test/mariages.test.js.

const MOIS_VIDE = "";

// "1900-02-24" -> "24/02/1900"
export function dateFr(iso) {
  const [a, m, j] = String(iso).slice(0, 10).split("-");
  return a && m && j ? `${j}/${m}/${a}` : MOIS_VIDE;
}

// 1234 -> "1 234" (espace insécable fine, comme en français)
export const nombre = (n) => new Intl.NumberFormat("fr-FR").format(n);

// URL http(s) utilisable dans un lien, sinon chaîne vide (refuse par ex. "javascript:...")
function urlWeb(url) {
  const u = String(url ?? "").trim();
  return /^https?:\/\//i.test(u) ? u : "";
}

// Lien vers l'acte sur le site des archives : l'URL du registre (terminée par "/1/")
// avec le n° de scan à la place du "1". Chaîne vide si le registre n'a pas d'URL exploitable.
// (Même règle que CommuneMariageItem.LienActe dans l'application MVC.)
export function lienActe(urlRegistre, scan) {
  const fin = "/1/";
  const url = String(urlRegistre ?? "").trim();
  if (!url.endsWith(fin) || !/^https?:\/\//i.test(url)) return "";
  return `${url.slice(0, -fin.length)}/${scan}/`;
}

// "à" + nom de commune, avec l'article contracté : "Le Chambon" -> "au Chambon",
// "Les Vans" -> "aux Vans", "La Voulte" -> "à La Voulte", "Dornas" -> "à Dornas".
export function aLieu(nom) {
  const n = String(nom ?? "").trim();
  if (/^Le\s/.test(n)) return `au ${n.slice(3).trim()}`;
  if (/^Les\s/.test(n)) return `aux ${n.slice(4).trim()}`;
  return `à ${n}`;
}

// Des notes qui contiennent "!!" (à n'importe quelle place) signalent un acte du registre qui n'est pas un mariage (divorce
// transcrit, rectification d'un ancien acte...) : il reste dans le tableau, le compteur et la recherche,
// mais on ne le compte ni dans le graphique, ni pour savoir si une année contient des mariages.
export const estHorsMariage = (m) => String(m.notes ?? "").includes("!!");
// Un divorce est saisi dans le registre où il a été transcrit, avec la mention "!! Divorce".
export const estDivorce = (m) => /!!\s*divorce/i.test(String(m.notes ?? ""));
export const nbMariagesDe = (registre) => registre.mariages.filter((m) => !estHorsMariage(m)).length;

// Les tables décennales commencent en 1803 : 1803-1812, 1813-1822, ..., 1923-1932.
const PREMIERE_TABLE = 1803;

// Par défaut on compte les mariages (champ `mariages` de chaque table) ; les naissances passent
// { cle: "naissances", compter: nbNaissancesDe } (lib/naissances.js).
export function decennies(registres, { cle = "mariages", compter = nbMariagesDe } = {}) {
  const annees = registres.map((r) => r.annee);
  if (annees.length === 0) return [];
  const debutDe = (annee) => PREMIERE_TABLE + 10 * Math.floor((annee - PREMIERE_TABLE) / 10);

  const tables = new Map();
  for (let debut = debutDe(Math.min(...annees)); debut <= Math.max(...annees); debut += 10) {
    tables.set(debut, { debut, fin: debut + 9, label: `${debut}–${debut + 9}`, [cle]: 0 });
  }
  for (const r of registres) tables.get(debutDe(r.annee))[cle] += compter(r);
  return [...tables.values()];
}

export function analyser(donnees) {
  const registres = donnees.registres;
  const annees = registres.map((r) => r.annee);
  return {
    nbRegistres: registres.length,
    // Nombre de lignes du tableau (actes « !! » compris) : c'est le compteur du filtre
    nbLignes: registres.reduce((n, r) => n + r.mariages.length, 0),
    nbMariages: registres.reduce((n, r) => n + nbMariagesDe(r), 0),
    premiereAnnee: Math.min(...annees),
    derniereAnnee: Math.max(...annees),
    // Registre entièrement relu, qui ne contient aucun mariage (la note de l'application l'explique)
    // même s'il contient un divorce ou un autre acte « !! »
    sansMariage: registres
      .filter((r) => r.complet && nbMariagesDe(r) === 0)
      .map((r) => ({ annee: r.annee, notes: r.notes, url: urlWeb(r.url) })),
    // Registres encore en brouillon dans l'application
    nonVerifies: registres.filter((r) => !r.complet).map((r) => r.annee),
    decennies: decennies(registres),
  };
}

// Page d'accueil : une entrée par commune (ordre alphabétique) + date de la dernière mise à jour.
// `donneesParSlug` est l'objet `mariages` d'Eleventy : un fichier JSON par commune.
export function communes(donneesParSlug) {
  const liste = Object.values(donneesParSlug)
    .filter((d) => d?.commune && d.registres?.length)
    .map((d) => ({ ...d.commune, ...analyser(d) }))
    .sort((a, b) => a.nom.localeCompare(b.nom, "fr"));
  const dates = Object.values(donneesParSlug).map((d) => d?.misAJourLe).filter(Boolean).sort();
  return { liste, misAJourLe: dates[dates.length - 1] ?? "" };
}

const esc = (s) =>
  String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// Pas "rond" pour l'axe vertical (4 à 5 graduations)
export function pasRond(max) {
  const brut = Math.max(max, 1) / 5;
  return [1, 2, 5, 10, 20, 25, 50, 100, 200, 500].find((p) => p >= brut) ?? 1000;
}

// Histogramme SVG : nombre de mariages par table décennale (ou, avec { cle: "naissances", mot: "naissance" },
// de naissances : `cle` = champ compté de chaque table, `mot` = son nom au singulier pour les infobulles).
// Les couleurs viennent de classes CSS (css/site.css), pour suivre le thème clair/sombre.
export function graphiqueDecennal(tables, titre = "Mariages par table décennale", { cle = "mariages", mot = "mariage" } = {}) {
  const L = 640, H = 300;
  const marge = { g: 36, d: 8, h: 22, b: 46 };
  const largeur = L - marge.g - marge.d;
  const hauteur = H - marge.h - marge.b;

  const pas = pasRond(Math.max(0, ...tables.map((t) => t[cle])));
  const haut = Math.max(pas, Math.ceil(Math.max(0, ...tables.map((t) => t[cle])) / pas) * pas);
  const y = (v) => marge.h + hauteur - (v / haut) * hauteur;

  const case_ = largeur / tables.length;
  const lBarre = Math.min(28, case_ * 0.62);

  const parts = [];
  parts.push(
    `<svg class="graphique" viewBox="0 0 ${L} ${H}" role="img" aria-labelledby="g-titre g-desc" xmlns="http://www.w3.org/2000/svg">`,
    `<title id="g-titre">${esc(titre)}</title>`,
    `<desc id="g-desc">Histogramme : ${esc(tables.map((t) => `${t.label} : ${t[cle]}`).join(" ; "))}.</desc>`,
  );

  // Grille et axe vertical
  for (let v = 0; v <= haut; v += pas) {
    parts.push(
      `<line class="g-grille" x1="${marge.g}" x2="${L - marge.d}" y1="${y(v)}" y2="${y(v)}"/>`,
      `<text class="g-axe" x="${marge.g - 6}" y="${y(v) + 4}" text-anchor="end">${v}</text>`,
    );
  }

  tables.forEach((t, i) => {
    const cx = marge.g + case_ * (i + 0.5);
    const x = cx - lBarre / 2;
    const h = y(0) - y(t[cle]);
    const r = Math.min(4, h);
    const infobulle = `${t.label} : ${t[cle]} ${mot}${t[cle] > 1 ? "s" : ""}`;

    parts.push(`<g class="g-colonne"><title>${esc(infobulle)}</title>`);
    if (t[cle] > 0) {
      // Barre dont seul le haut est arrondi (le pied reste collé à l'axe)
      parts.push(
        `<path class="g-barre" d="M${x},${y(0)} v${-(h - r)} a${r},${r} 0 0 1 ${r},${-r} h${lBarre - 2 * r} a${r},${r} 0 0 1 ${r},${r} v${h - r} z"/>`,
      );
    }
    parts.push(
      `<text class="g-valeur" x="${cx}" y="${y(t[cle]) - 5}" text-anchor="middle">${t[cle]}</text>`,
    );
    // Libellé de l'axe horizontal : sur deux lignes pour tenir dans la largeur d'une barre
    parts.push(
      `<text class="g-axe" x="${cx}" y="${y(0) + 16}" text-anchor="middle">${t.debut}</text>`,
      `<text class="g-axe" x="${cx}" y="${y(0) + 30}" text-anchor="middle">à ${t.fin}</text>`,
    );
    parts.push(`</g>`);
  });

  parts.push(`<line class="g-base" x1="${marge.g}" x2="${L - marge.d}" y1="${y(0)}" y2="${y(0)}"/>`, `</svg>`);
  return parts.join("\n");
}
