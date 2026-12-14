// Article « Quand se marie-t-on ? » : à partir des chiffres agrégés (src/_data/analyses/saisons-mariages-20261214.json),
// prépare les graphiques SVG, les légendes et les nombres déjà formatés pour le gabarit.
// Les agrégats viennent de la base de l'application (mariages 1863-1932, Saint-Andéol et Le Chambon réunis,
// divorces exclus) ; ils sont recalculés à la main quand les données changent.
import { fr0, fr1, pct0, pct1, graphiqueColonnes, graphiqueLignes, graphiqueSemaines, graphiqueChaleur } from "./graphiques.js";

const liste = (items) => items.join(" ; ");

export function construireSaisons(d) {
  const c = d.chiffres;
  const moisPar = (n) => d.mois.find((r) => r.mois === n);
  const paq = (n) => d.paques.find((r) => r.mois === n);
  const per = (p) => d.periodes.find((r) => r.periode === p);
  const jour = (p) => d.jours.find((r) => r.periode === p);

  const svg = {};

  svg.mois = graphiqueColonnes({
    id: "g-mois",
    titre: "Part des mariages de chaque mois",
    description: `Histogramme, part des mariages par mois : ${liste(d.mois.map((r) => `${r.nom} ${pct1(r.part)}`))}. Une répartition uniforme donnerait 8,3 % par mois.`,
    points: d.mois.map((r) => ({
      label: r.abr,
      valeur: r.part,
      infobulle: `${r.nom} : ${fr0(r.total)} mariages, ${pct1(r.part)} du total`,
      etiquette: [1, 2, 3, 12].includes(r.mois) ? pct1(r.part) : null,
    })),
    formatAxe: pct0,
    ref: { v: 100 / 12 },
  });

  svg.semaines = graphiqueSemaines({
    id: "g-semaines",
    titre: "Mariages par semaine autour du mercredi des Cendres",
    description: `Histogramme, mariages par semaine comptée depuis le mercredi des Cendres, de 9 semaines avant à 12 semaines après. Le Carême, de 0 à 6,5 semaines, est presque vide.`,
    semaines: d.semaines,
  });

  const classesPaques = ["g-serie-0", "g-serie-1", "g-serie-2"];
  const seriesPaques = [
    { nom: "Cendres avant le 14 février", cle: "precoces" },
    { nom: "entre les deux", cle: "moyennes" },
    { nom: "Cendres après le 25 février", cle: "tardives" },
  ].map((s, i) => ({ nom: s.nom, classe: classesPaques[i], valeurs: d.paques.map((r) => r[s.cle]) }));
  svg.paques = graphiqueLignes({
    id: "g-paques",
    titre: "Mariages par an, de janvier à mai, selon la date de Pâques",
    description: `Courbes, mariages par an selon la date de Pâques. ${seriesPaques.map((s) => `${s.nom} : ${s.valeurs.map(fr1).join(", ")}`).join(". ")} (de janvier à mai).`,
    categories: d.paques.map((r) => ({ label: r.nom })),
    series: seriesPaques,
    formatValeur: fr1,
    hauteur: 280,
  });

  const seriesLieux = [
    { nom: "Dornas", cle: "dornas" },
    { nom: "Saint-Andéol et Le Chambon", cle: "andeol" },
    { nom: "Saint-Martial", cle: "martial" },
  ].map((s, i) => ({ nom: s.nom, classe: `g-serie-${i}`, valeurs: d.mois.map((r) => r[s.cle]) }));
  svg.lieux = graphiqueLignes({
    id: "g-lieux",
    titre: "Part des mariages de chaque mois, pour chacun des trois lieux",
    description: `Courbes, part des mariages tombant dans chaque mois pour trois lieux. ${seriesLieux.map((s) => `${s.nom} : ${s.valeurs.map(fr1).join(", ")}`).join(". ")} (de janvier à décembre, en %).`,
    categories: d.mois.map((r) => ({ label: r.abr, nom: r.nom })),
    series: seriesLieux,
    formatAxe: pct0,
    formatValeur: pct1,
  });

  svg.libres = graphiqueColonnes({
    id: "g-libres",
    titre: "Indice mensuel des mariages hors Carême et Avent",
    description: `Histogramme, indice mensuel (100 = moyenne de l'année) hors jours de Carême et d'Avent : ${liste(d.libres.map((r) => `${r.nom} ${r.indice}`))}. Mars est omis.`,
    points: d.libres.map((r) => ({
      label: r.nom,
      valeur: r.indice,
      infobulle: `${r.nom} : indice ${r.indice}`,
      etiquette: [2, 7, 8, 12].includes(r.mois) ? String(r.indice) : null,
    })),
    ref: { v: 100, label: "moyenne = 100" },
  });

  svg.annees = graphiqueColonnes({
    id: "g-annees",
    titre: "Nombre de mariages de chaque année, 1863-1932",
    description: `Histogramme, mariages par an de 1863 à 1932. Creux : ${c.n1870} en 1870, ${c.n1915} en 1915 ; pic : ${c.n1920} en 1920.`,
    points: d.annees.map((r) => ({
      label: String(r.annee),
      valeur: r.n,
      infobulle: `${r.annee} : ${r.n} mariage${r.n > 1 ? "s" : ""}`,
      axe: r.annee % 10 === 0,
      etiquette: [1870, 1915, 1920].includes(r.annee) ? String(r.n) : null,
      gris: r.annee >= 1914 && r.annee <= 1918,
    })),
    hauteur: 260,
  });

  svg.guerre = graphiqueChaleur({
    id: "g-guerre",
    titre: "Mariages par mois de 1913 à 1921",
    description: `Grille année par mois, de 1913 à 1921. En 1914 : ${c.fev1914} mariages en février puis aucun d'août à décembre. En janvier 1920 : ${c.janv1920}.`,
    lignes: d.guerre,
  });

  const classesJours = ["g-serie-0", "g-serie-1", "g-serie-2", "g-serie-3"];
  const seriesJours = [
    { nom: "Lundi", cle: "lundi" },
    { nom: "Mercredi", cle: "mercredi" },
    { nom: "Vendredi", cle: "vendredi" },
    { nom: "Samedi", cle: "samedi" },
  ].map((s, i) => ({ nom: s.nom, classe: classesJours[i], valeurs: d.jours.map((r) => r[s.cle]) }));
  svg.jours = graphiqueLignes({
    id: "g-jours",
    titre: "Part des mariages célébrés chaque jour de la semaine, par période de cinq ans",
    description: `Courbes, part des mariages célébrés le lundi, le mercredi, le vendredi et le samedi par période de cinq ans, de 1863 à 1932. ${seriesJours.map((s) => `${s.nom} : ${s.valeurs.join(", ")}`).join(". ")} (en %).`,
    categories: d.jours.map((r, i) => ({ label: r.periode.slice(0, 4), nom: r.periode, axe: i % 2 === 0 })),
    series: seriesJours,
    formatAxe: pct0,
    formatValeur: pct0,
  });

  // Nombres du texte, déjà mis en forme (virgule décimale, espace insécable)
  const t = {
    total: fr0(c.total),
    divorces: c.divorces,
    fevPct: fr1(c.fevrier_part),
    decPct: fr1(c.decembre_part),
    hiverPct: fr0(Math.round(c.hiver_part)),
    fev: fr0(c.fevrier),
    janv: fr0(c.janvier),
    mars: fr0(c.mars),
    dec: fr0(c.decembre),
    careme: c.careme,
    caremePct: fr1(c.careme_part),
    caremeCal: fr1(c.careme_cal),
    avent: c.avent,
    aventCal: fr1(c.avent_cal),
    fevAvantCendres: c.fev_avant_cendres,
    quatorzePct: fr1(c.quatorze_part),
    precoces: c.annees_precoces,
    tardives: c.annees_tardives,
    paqJanvPrecoces: fr1(paq(1).precoces),
    paqFevPrecoces: fr1(paq(2).precoces),
    paqAvrPrecoces: fr1(paq(4).precoces),
    paqJanvTardives: fr1(paq(1).tardives),
    paqFevTardives: fr1(paq(2).tardives),
    paqAvrTardives: fr1(paq(4).tardives),
    fevDornas: fr1(moisPar(2).dornas),
    fevMartial: fr1(moisPar(2).martial),
    fevAndeol: fr1(moisPar(2).andeol),
    libreJuin: moisLibre(d, 6),
    libreJuil: moisLibre(d, 7),
    libreAout: moisLibre(d, 8),
    libreFev: moisLibre(d, 2),
    n1870: c.n1870,
    n1871: c.n1871,
    n1914: c.n1914,
    n1915: c.n1915,
    n1919: c.n1919,
    n1920: c.n1920,
    fev1914: c.fev1914,
    janv1920: c.janv1920,
    fevPeriode1: fr1(per("1863-1882").fevrier),
    fevPeriode4: fr1(per("1919-1932").fevrier),
    decAvant: c.dec_avant_1914,
    decApres: c.dec_apres_1919,
    merc9397: jour("1893-97").mercredi,
    lundi6367: jour("1863-67").lundi,
    sam2832: jour("1928-32").samedi,
    dim2832: jour("1928-32").dimanche,
  };

  const legende = (series) => series.map((s) => ({ nom: s.nom, classe: s.classe }));
  return {
    ...d,
    t,
    svg,
    legendes: { paques: legende(seriesPaques), lieux: legende(seriesLieux), jours: legende(seriesJours) },
  };
}

function moisLibre(d, mois) {
  return d.libres.find((r) => r.mois === mois).indice;
}
