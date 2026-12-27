// Calcule les chiffres de l'article « Quand se marie-t-on ? » à partir des JSON exportés par l'application
// et les fige dans src/_data/analyses/saisons-mariages-<date>.json.
//
//   node scripts/calculer-saisons.mjs 2026-12-27
//
// La date (celle où les chiffres sont arrêtés) nomme le fichier. Après un nouveau calcul, faire pointer
// src/_data/saisons.js et test/graphiques.test.js sur ce fichier, puis relire le texte de l'article.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { estHorsMariage } from "../lib/mariages.js";

const DEBUT = 1803;
const FIN = 1932;
// Lieux de l'étude : Le Chambon (commune créée en 1904) est réuni à Saint-Andéol
const LIEUX = { dornas: ["dornas"], andeol: ["saint-andeol-de-fourchades", "le-chambon"], martial: ["saint-martial"] };

const arrete = process.argv[2];
if (!/^\d{4}-\d{2}-\d{2}$/.test(arrete ?? "")) throw new Error("Usage : node scripts/calculer-saisons.mjs AAAA-MM-JJ");

const data = [];
let horsMariage = 0;
for (const [lieu, slugs] of Object.entries(LIEUX)) {
  for (const slug of slugs) {
    const commune = JSON.parse(readFileSync(new URL(`../src/_data/mariages/${slug}.json`, import.meta.url), "utf8"));
    for (const registre of commune.registres) {
      if (registre.annee < DEBUT || registre.annee > FIN) continue;
      for (const m of registre.mariages) {
        if (estHorsMariage(m)) { horsMariage++; continue; }
        const [a, mois, j] = m.date.slice(0, 10).split("-").map(Number);
        data.push({ lieu, annee: registre.annee, mois, date: Date.UTC(a, mois - 1, j) });
      }
    }
  }
}

const JOUR = 86_400_000;
const noms = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const abr = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
const longueurs = [31, 28.25, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const annees = Array.from({ length: FIN - DEBUT + 1 }, (_, i) => DEBUT + i);
const moisDeLAnnee = Array.from({ length: 12 }, (_, i) => i + 1);

const arrondi = (v, d = 1) => Math.round(v * 10 ** d) / 10 ** d;
const part = (n, total) => arrondi((100 * n) / total);
const compte = (liste, cond) => liste.filter(cond).length;

// Dimanche de Pâques (calendrier grégorien)
function paques(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  return Date.UTC(y, Math.floor((h + l - 7 * m + 114) / 31) - 1, ((h + l - 7 * m + 114) % 31) + 1);
}
const cendres = (y) => paques(y) - 46 * JOUR;
const anneeDe = (t) => new Date(t).getUTCFullYear();
const moisDe = (t) => new Date(t).getUTCMonth() + 1;
const enCareme = (t) => t >= cendres(anneeDe(t)) && t < paques(anneeDe(t));
// Avent : du 4e dimanche avant Noël à Noël
function enAvent(t) {
  const noel = Date.UTC(anneeDe(t), 11, 25);
  const dimanche4 = noel - (new Date(noel).getUTCDay() || 7) * JOUR;
  return t >= dimanche4 - 21 * JOUR && t <= noel;
}

const total = data.length;
const mois = moisDeLAnnee.map((m) => {
  const n = compte(data, (x) => x.mois === m);
  const attendu = (100 * longueurs[m - 1]) / 365.25;
  const partLieu = (lieu) => part(compte(data, (x) => x.lieu === lieu && x.mois === m), compte(data, (x) => x.lieu === lieu));
  return {
    mois: m, nom: noms[m - 1], abr: abr[m - 1], total: n, part: part(n, total), indice: Math.round(part(n, total) / attendu * 100),
    dornas: partLieu("dornas"), andeol: partLieu("andeol"), martial: partLieu("martial"),
  };
});

// Semaines comptées depuis le mercredi des Cendres de l'année du mariage
const semaines = Array.from({ length: 22 }, (_, i) => i - 9).map((semaine) => ({
  semaine,
  n: compte(data, (x) => Math.floor((x.date - cendres(anneeDe(x.date))) / JOUR / 7) === semaine),
}));

// Mariages par an selon que les Cendres tombent tôt ou tard
const categorie = (y) =>
  cendres(y) <= Date.UTC(y, 1, 13) ? "precoces" : cendres(y) >= Date.UTC(y, 1, 26) ? "tardives" : "moyennes";
const nbAnnees = (c) => compte(annees, (y) => categorie(y) === c);
const paquesMois = [1, 2, 3, 4, 5].map((m) => ({
  mois: m, nom: abr[m - 1],
  ...Object.fromEntries(["precoces", "moyennes", "tardives"].map((c) =>
    [c, arrondi(compte(data, (x) => x.mois === m && categorie(x.annee) === c) / nbAnnees(c))])),
}));

// Jours de l'année, pour comparer aux jours « disponibles »
const jours = [];
for (let t = Date.UTC(DEBUT, 0, 1); t <= Date.UTC(FIN, 11, 31); t += JOUR) jours.push(t);
const libre = (t) => !enCareme(t) && !enAvent(t);
const joursLibres = jours.filter(libre);
const mariagesLibres = data.filter((x) => libre(x.date));
const moyenneLibre = mariagesLibres.length / joursLibres.length;
// Mars omis : presque tous ses jours sont en Carême
const libres = moisDeLAnnee.filter((m) => m !== 3).map((m) => ({
  mois: m, nom: abr[m - 1],
  indice: Math.round(compte(mariagesLibres, (x) => x.mois === m) / compte(joursLibres, (t) => moisDe(t) === m) / moyenneLibre * 100),
}));

const parAn = annees.map((annee) => ({ annee, n: compte(data, (x) => x.annee === annee) }));
const nAn = (y) => parAn.find((r) => r.annee === y).n;
const grille = (debut, fin) =>
  annees.filter((a) => a >= debut && a <= fin).flatMap((annee) =>
    moisDeLAnnee.map((m) => ({ annee, mois: m, n: compte(data, (x) => x.annee === annee && x.mois === m) })));

const periodes = [[1803, 1832], [1833, 1862], [1863, 1892], [1893, 1913], [1919, 1932]].map(([a, b]) => {
  const s = data.filter((x) => x.annee >= a && x.annee <= b);
  return {
    periode: `${a}-${b}`, mariages: s.length, par_an: arrondi(s.length / (b - a + 1)),
    fevrier: part(compte(s, (x) => x.mois === 2), s.length), decembre: part(compte(s, (x) => x.mois === 12), s.length),
    careme: compte(s, (x) => enCareme(x.date)), avent: compte(s, (x) => enAvent(x.date)),
  };
});

const lundiEnPremier = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];
const joursSemaine = [];
for (let a = DEBUT; a <= FIN; a += 10) {
  const s = data.filter((x) => x.annee >= a && x.annee <= a + 9);
  joursSemaine.push({
    periode: `${a}-${a + 9}`, mariages: s.length,
    ...Object.fromEntries(lundiEnPremier.map((nom, i) =>
      [nom, Math.round((100 * compte(s, (x) => (new Date(x.date).getUTCDay() + 6) % 7 === i)) / s.length)])),
  });
}

// 1813 : comparaison avec la moyenne des cinq années précédentes
const moyenne = (liste) => liste.reduce((s, v) => s + v, 0) / liste.length;
const avant1813 = [1808, 1809, 1810, 1811, 1812];
const de1813 = data.filter((x) => x.annee === 1813).sort((a, b) => a.date - b.date);
const iso = (t) => new Date(t).toISOString().slice(0, 10);
const conscription = {
  total: de1813.length,
  moyenne: arrondi(moyenne(avant1813.map(nAn))),
  lieux: Object.fromEntries(Object.keys(LIEUX).map((lieu) => [lieu, {
    n: compte(de1813, (x) => x.lieu === lieu),
    moyenne: arrondi(compte(data, (x) => x.lieu === lieu && avant1813.includes(x.annee)) / avant1813.length),
  }])),
  grille: grille(1808, 1818),
  premier: iso(de1813[0].date),
  cendres: iso(cendres(1813)),
  janvierAMars: compte(de1813, (x) => x.mois <= 3),
  janvierAMarsMoyenne: arrondi(moyenne(avant1813.map((y) => compte(data, (x) => x.annee === y && x.mois <= 3)))),
  avrilAJuin: compte(de1813, (x) => x.mois >= 4 && x.mois <= 6),
  novembre: compte(de1813, (x) => x.mois === 11),
  novembreMoyenne: arrondi(moyenne(avant1813.map((y) => compte(data, (x) => x.annee === y && x.mois === 11)))),
  novembre18et19: compte(de1813, (x) => ["1813-11-18", "1813-11-19"].includes(iso(x.date))),
  careme: compte(de1813, (x) => enCareme(x.date)),
  avent: compte(de1813, (x) => enAvent(x.date)),
};

const nMois = (m) => mois[m - 1].total;
const nCareme = compte(data, (x) => enCareme(x.date));
const nAvent = compte(data, (x) => enAvent(x.date));
const quatorze = compte(data, (x) => {
  const ecart = (x.date - cendres(anneeDe(x.date))) / JOUR;
  return ecart >= -14 && ecart < 0;
});
const chiffres = {
  total,
  hors_mariage: horsMariage,
  annee_debut: DEBUT,
  annee_fin: FIN,
  ...Object.fromEntries(Object.keys(LIEUX).map((l) => [l, compte(data, (x) => x.lieu === l)])),
  janvier: nMois(1), fevrier: nMois(2), mars: nMois(3), decembre: nMois(12),
  fevrier_part: mois[1].part, decembre_part: mois[11].part,
  hiver_part: part(nMois(12) + nMois(1) + nMois(2), total),
  careme: nCareme, careme_part: part(nCareme, total), careme_cal: part(compte(jours, enCareme), jours.length),
  avent: nAvent, avent_part: part(nAvent, total), avent_cal: part(compte(jours, enAvent), jours.length),
  fev_avant_cendres: compte(data, (x) => x.mois === 2 && x.date < cendres(anneeDe(x.date))),
  quatorze_part: part(quatorze, total),
  annees_precoces: nbAnnees("precoces"),
  annees_tardives: nbAnnees("tardives"),
  moyenne_par_an: arrondi(total / annees.length),
  ...Object.fromEntries([1813, 1814, 1870, 1871, 1914, 1915, 1919, 1920].map((y) => [`n${y}`, nAn(y)])),
  fev1914: compte(data, (x) => x.annee === 1914 && x.mois === 2),
  janv1920: compte(data, (x) => x.annee === 1920 && x.mois === 1),
  dec_avant_1914: compte(data, (x) => x.mois === 12 && x.annee <= 1913),
  dec_apres_1919: compte(data, (x) => x.mois === 12 && x.annee >= 1919),
};

const sortie = {
  misAJourLe: arrete,
  chiffres, mois, semaines, paques: paquesMois, libres, annees: parAn,
  guerre: grille(1913, 1921), conscription, periodes, jours: joursSemaine,
};
const fichier = new URL(`../src/_data/analyses/saisons-mariages-${arrete.replaceAll("-", "")}.json`, import.meta.url);
mkdirSync(new URL(".", fichier), { recursive: true });
writeFileSync(fichier, JSON.stringify(sortie, null, 1) + "\n");

const { grille: _, ...resume } = conscription;
console.log(JSON.stringify({ chiffres, conscription: resume, periodes }, null, 1));
console.log(paquesMois, libres.map((r) => `${r.nom} ${r.indice}`).join(" "));
console.log(mois.map((r) => `${r.abr} ${r.total} ${r.part} | ${r.dornas}/${r.andeol}/${r.martial}`).join("\n"));
console.log(joursSemaine.map((r) => [r.periode, r.mariages, r.lundi, r.mardi, r.mercredi, r.jeudi, r.vendredi, r.samedi, r.dimanche].join(" ")).join("\n"));
console.log(semaines.map((s) => `${s.semaine}:${s.n}`).join(" "));
