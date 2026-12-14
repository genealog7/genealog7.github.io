// Graphiques SVG faits main pour les articles du blog (même principe que graphiqueDecennal dans mariages.js) :
// aucune bibliothèque, couleurs par classes CSS (css/site.css) pour suivre le thème clair/sombre,
// infobulles natives (<title>), valeurs détaillées dans <desc> pour les lecteurs d'écran.
import { pasRond } from "./mariages.js";

const L = 640;
const esc = (s) =>
  String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const nf0 = new Intl.NumberFormat("fr-FR");
const nf1 = new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
export const fr0 = (v) => nf0.format(v);
export const fr1 = (v) => nf1.format(v);
export const pct1 = (v) => `${fr1(v)} %`;
export const pct0 = (v) => `${fr0(v)} %`;

const entete = (id, H, titre, desc) => [
  `<svg class="graphique graphique-blog" viewBox="0 0 ${L} ${H}" role="img" aria-labelledby="${id}-t ${id}-d" xmlns="http://www.w3.org/2000/svg">`,
  `<title id="${id}-t">${esc(titre)}</title>`,
  `<desc id="${id}-d">${esc(desc)}</desc>`,
];

// Barre dont seul le haut est arrondi (le pied reste collé à l'axe)
function barre(x, yBase, h, largeur, classe) {
  const r = Math.min(4, h, largeur / 2);
  return `<path class="${classe}" d="M${x},${yBase} v${-(h - r)} a${r},${r} 0 0 1 ${r},${-r} h${largeur - 2 * r} a${r},${r} 0 0 1 ${r},${r} v${h - r} z"/>`;
}

// Grille horizontale et graduations de l'axe vertical ; renvoie la fonction d'échelle y(valeur)
function axeVertical(parts, { max, m, H, formatAxe }) {
  const pas = pasRond(max);
  const haut = Math.max(pas, Math.ceil(max / pas) * pas);
  const hauteur = H - m.h - m.b;
  const y = (v) => m.h + hauteur - (v / haut) * hauteur;
  for (let v = 0; v <= haut; v += pas) {
    parts.push(
      `<line class="g-grille" x1="${m.g}" x2="${L - m.d}" y1="${y(v)}" y2="${y(v)}"/>`,
      `<text class="g-axe" x="${m.g - 6}" y="${y(v) + 4}" text-anchor="end">${esc(formatAxe(v))}</text>`,
    );
  }
  return { y, hauteur };
}

// Histogramme.
// points : [{ label, valeur, infobulle, etiquette?, axe? (défaut oui), gris? }]
// ref : { v, label? } ligne de référence en pointillés
export function graphiqueColonnes({ id, points, titre, description, formatAxe = fr0, ref = null, hauteur = 280 }) {
  const H = hauteur;
  const m = { g: 46, d: 10, h: 28, b: 30 };
  const largeur = L - m.g - m.d;
  const parts = entete(id, H, titre, description);
  const max = Math.max(0, ...points.map((p) => p.valeur));
  const { y } = axeVertical(parts, { max, m, H, formatAxe });

  const c = largeur / points.length;
  const lb = Math.min(24, Math.max(2, c - 2));
  points.forEach((p, i) => {
    const cx = m.g + c * (i + 0.5);
    const h = y(0) - y(p.valeur);
    parts.push(`<g class="g-colonne"><title>${esc(p.infobulle)}</title>`);
    parts.push(`<rect class="g-survol" x="${m.g + c * i}" y="${m.h}" width="${c}" height="${H - m.h - m.b}"/>`);
    if (h > 0.5) parts.push(barre(cx - lb / 2, y(0), h, lb, p.gris ? "g-barre g-barre--gris" : "g-barre"));
    if (p.etiquette) parts.push(`<text class="g-valeur" x="${cx}" y="${y(p.valeur) - 5}" text-anchor="middle">${esc(p.etiquette)}</text>`);
    if (p.axe !== false) parts.push(`<text class="g-axe" x="${cx}" y="${y(0) + 16}" text-anchor="middle">${esc(p.label)}</text>`);
    parts.push(`</g>`);
  });

  parts.push(`<line class="g-base" x1="${m.g}" x2="${L - m.d}" y1="${y(0)}" y2="${y(0)}"/>`);
  if (ref) {
    parts.push(`<line class="g-ref" x1="${m.g}" x2="${L - m.d}" y1="${y(ref.v)}" y2="${y(ref.v)}"/>`);
    if (ref.label) parts.push(`<text class="g-axe" x="${L - m.d}" y="${y(ref.v) - 5}" text-anchor="end">${esc(ref.label)}</text>`);
  }
  parts.push(`</svg>`);
  return parts.join("\n");
}

// Courbes.
// categories : [{ label, axe? (défaut oui), nom? (pour l'infobulle) }]
// series : [{ nom, classe (g-serie-0…), valeurs }]
export function graphiqueLignes({ id, categories, series, titre, description, formatAxe = fr0, formatValeur = fr0, hauteur = 290 }) {
  const H = hauteur;
  const m = { g: 46, d: 10, h: 18, b: 30 };
  const largeur = L - m.g - m.d;
  const parts = entete(id, H, titre, description);
  const max = Math.max(0, ...series.flatMap((s) => s.valeurs));
  const { y } = axeVertical(parts, { max, m, H, formatAxe });

  const c = largeur / categories.length;
  const x = (i) => m.g + c * (i + 0.5);
  categories.forEach((cat, i) => {
    if (cat.axe !== false) parts.push(`<text class="g-axe" x="${x(i)}" y="${y(0) + 16}" text-anchor="middle">${esc(cat.label)}</text>`);
  });
  parts.push(`<line class="g-base" x1="${m.g}" x2="${L - m.d}" y1="${y(0)}" y2="${y(0)}"/>`);

  for (const s of series) {
    const d = s.valeurs.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
    parts.push(`<path class="g-ligne ${s.classe}" d="${d}"/>`);
  }
  // Points par-dessus les courbes ; l'infobulle donne tous les chiffres de la catégorie
  categories.forEach((cat, i) => {
    const nom = cat.nom ?? cat.label;
    const detail = series.map((s) => `${s.nom} : ${formatValeur(s.valeurs[i])}`).join(" ; ");
    parts.push(`<g class="g-colonne"><title>${esc(`${nom} – ${detail}`)}</title>`);
    parts.push(`<rect class="g-survol" x="${m.g + c * i}" y="${m.h}" width="${c}" height="${H - m.h - m.b}"/>`);
    for (const s of series) parts.push(`<circle class="g-point ${s.classe}" cx="${x(i)}" cy="${y(s.valeurs[i])}" r="4"/>`);
    parts.push(`</g>`);
  });
  parts.push(`</svg>`);
  return parts.join("\n");
}

// Mariages par semaine, comptée depuis le mercredi des Cendres (semaine 0 = les 7 jours qui commencent aux Cendres).
// Le Carême dure 46 jours : zone grisée de 0 à 46/7 semaines, Pâques en pointillés.
export function graphiqueSemaines({ id, semaines, titre, description }) {
  const H = 290;
  const m = { g: 46, d: 10, h: 34, b: 30 };
  const largeur = L - m.g - m.d;
  const debut = -9, fin = 13;
  const x = (k) => m.g + ((k - debut) / (fin - debut)) * largeur;
  const parts = entete(id, H, titre, description);
  const max = Math.max(0, ...semaines.map((s) => s.n));
  const { y } = axeVertical(parts, { max, m, H, formatAxe: fr0 });
  const pAques = 46 / 7;

  // La zone passe derrière la grille déjà tracée : on la place en tête des éléments dessinés
  parts.splice(3, 0, `<rect class="g-zone" x="${x(0)}" y="${m.h}" width="${x(pAques) - x(0)}" height="${H - m.h - m.b}"/>`);
  parts.push(
    `<text class="g-axe" x="${(x(0) + x(pAques)) / 2}" y="${m.h + 16}" text-anchor="middle">Carême</text>`,
    `<line class="g-ref" x1="${x(pAques)}" x2="${x(pAques)}" y1="${m.h - 8}" y2="${y(0)}"/>`,
    `<text class="g-axe" x="${x(pAques)}" y="${m.h - 12}" text-anchor="middle">Pâques</text>`,
  );
  for (const t of [-8, -4, 0, 4, 8, 12]) {
    const lib = t === 0 ? "Cendres" : `${t > 0 ? "+" : "−"}${Math.abs(t)} sem.`;
    parts.push(`<text class="g-axe" x="${x(t)}" y="${y(0) + 16}" text-anchor="middle">${lib}</text>`);
  }
  const c = x(1) - x(0);
  const lb = Math.min(24, c - 2);
  const pic = Math.max(...semaines.map((s) => s.n));
  for (const s of semaines) {
    const k = s.semaine;
    const quand = k === -1 ? "Semaine avant les Cendres" : k < 0 ? `${-k} semaines avant les Cendres` : k === 0 ? "Semaine des Cendres" : `${k} semaine${k > 1 ? "s" : ""} après les Cendres`;
    const h = y(0) - y(s.n);
    parts.push(`<g class="g-colonne"><title>${esc(`${quand} : ${fr0(s.n)} mariage${s.n > 1 ? "s" : ""}`)}</title>`);
    parts.push(`<rect class="g-survol" x="${x(k)}" y="${m.h}" width="${c}" height="${H - m.h - m.b}"/>`);
    if (h > 0.5) parts.push(barre(x(k) + (c - lb) / 2, y(0), h, lb, "g-barre"));
    if (s.n === pic) parts.push(`<text class="g-valeur" x="${x(k) + c / 2}" y="${y(s.n) - 5}" text-anchor="middle">${fr0(s.n)}</text>`);
    parts.push(`</g>`);
  }
  parts.push(`<line class="g-base" x1="${m.g}" x2="${L - m.d}" y1="${y(0)}" y2="${y(0)}"/>`, `</svg>`);
  return parts.join("\n");
}

// Grille année × mois : cases d'autant plus foncées que le nombre de mariages est grand.
// lignes : [{ annee, mois, n }]
export function graphiqueChaleur({ id, lignes, titre, description }) {
  const annees = [...new Set(lignes.map((r) => r.annee))];
  const m = { g: 48, d: 10, h: 24, b: 6 };
  const rh = 26;
  const H = m.h + annees.length * rh + m.b;
  const cw = (L - m.g - m.d) / 12;
  const max = Math.max(...lignes.map((r) => r.n));
  const noms = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
  const parts = entete(id, H, titre, description);
  for (let i = 0; i < 12; i++) parts.push(`<text class="g-axe" x="${m.g + i * cw + cw / 2}" y="${m.h - 8}" text-anchor="middle">${"JFMAMJJASOND"[i]}</text>`);
  annees.forEach((a, j) => parts.push(`<text class="g-axe" x="${m.g - 8}" y="${m.h + j * rh + rh / 2 + 4}" text-anchor="end">${a}</text>`));
  for (const r of lignes) {
    const x = m.g + (r.mois - 1) * cw + 1;
    const y = m.h + annees.indexOf(r.annee) * rh + 1;
    const p = r.n > 0 ? Math.round(10 + (90 * r.n) / max) : 0;
    parts.push(`<g class="g-colonne"><title>${esc(`${noms[r.mois - 1]} ${r.annee} : ${r.n} mariage${r.n > 1 ? "s" : ""}`)}</title>`);
    parts.push(
      r.n > 0
        ? `<rect class="g-case" style="fill:color-mix(in srgb, var(--barre) ${p}%, transparent)" x="${x}" y="${y}" width="${cw - 2}" height="${rh - 2}" rx="3"/>`
        : `<rect class="g-case g-case--vide" x="${x}" y="${y}" width="${cw - 2}" height="${rh - 2}" rx="3"/>`,
    );
    if (r.n > 0) parts.push(`<text class="g-case-texte${p > 55 ? " g-case-texte--fort" : ""}" x="${x + (cw - 2) / 2}" y="${y + (rh - 2) / 2 + 4}" text-anchor="middle">${r.n}</text>`);
    parts.push(`</g>`);
  }
  parts.push(`</svg>`);
  return parts.join("\n");
}
