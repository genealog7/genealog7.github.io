import test from "node:test";
import assert from "node:assert/strict";
import { aLieu, analyser, communes, estDivorce, nombre, dateFr, decennies, lienActe, graphiqueDecennal } from "../lib/mariages.js";
import { readFileSync } from "node:fs";

const reg = (annee, n, extra = {}) => ({
  annee,
  complet: true,
  url: "",
  notes: "",
  mariages: Array.from({ length: n }, (_, i) => ({ acte: i + 1, scan: i + 2 })),
  ...extra,
});

test("aLieu : au / aux / à La / à", () => {
  assert.equal(aLieu("Le Chambon"), "au Chambon");
  assert.equal(aLieu("Les Vans"), "aux Vans");
  assert.equal(aLieu("La Voulte"), "à La Voulte");
  assert.equal(aLieu("Dornas"), "à Dornas");
  assert.equal(aLieu("Saint-Martial"), "à Saint-Martial");
  assert.equal(aLieu("Lemps"), "à Lemps");
});

test("nombre : séparateur de milliers", () => {
  assert.equal(nombre(961), "961");
  assert.match(nombre(1234), /^1\s234$/);
});

test("dateFr", () => {
  assert.equal(dateFr("1900-02-24"), "24/02/1900");
});

test("lienActe remplace le 1 final par le n° de scan", () => {
  const url = "https://archives.ardeche.fr/ark:/39673/abc/daogrp/0/1/";
  assert.equal(lienActe(url, 7), "https://archives.ardeche.fr/ark:/39673/abc/daogrp/0/7/");
  assert.equal(lienActe("", 7), "");
  assert.equal(lienActe("https://exemple.fr/sans-fin", 7), "");
  assert.equal(lienActe("javascript:alert(1)//1/", 7), "");
});

test("décennies : 1803-1812, 1813-1822, ..., 1923-1932", () => {
  const registres = [];
  for (let a = 1803; a <= 1932; a++) registres.push(reg(a, 1));
  const t = decennies(registres);
  assert.equal(t.length, 13);
  assert.deepEqual([t[0].label, t[0].mariages], ["1803–1812", 10]);
  assert.deepEqual([t[12].label, t[12].mariages], ["1923–1932", 10]);
});

test("analyser : années sans mariage = registres complets vides", () => {
  const donnees = {
    registres: [
      reg(1840, 6),
      reg(1841, 0, { notes: "0 mariage", url: "https://archives.ardeche.fr/ark:/1/daogrp/0/1/" }),
      reg(1842, 0, { complet: false }), // pas encore saisi : ce n'est pas une année sans mariage
      reg(1843, 3),
    ],
  };
  const a = analyser(donnees);
  assert.deepEqual(a.sansMariage, [
    { annee: 1841, notes: "0 mariage", url: "https://archives.ardeche.fr/ark:/1/daogrp/0/1/" },
  ]);
  assert.deepEqual(a.nonVerifies, [1842]);
  assert.equal(a.nbMariages, 9);
});

test("notes « !! » (divorce, rectification) : un acte du registre, mais pas un mariage", () => {
  assert.ok(estDivorce({ notes: "!! Divorce" }));
  assert.ok(!estDivorce({ notes: "!! Rectification mariage 1880" }));
  assert.ok(!estDivorce({ notes: "Divorce le 23/05/1925" })); // note sur un mariage : reste un mariage
  assert.ok(!estDivorce({ notes: "" }));
  assert.ok(estDivorce({ notes: "(Jean + Rose Faure) !! Divorce" })); // « !! » n'importe où
  const divorce = { acte: 9, scan: 9, notes: "!! Divorce" };
  const donnees = {
    registres: [
      reg(1925, 2, { mariages: [{ acte: 1, scan: 2, notes: "Divorce le 23/05/1925" }, { acte: 2, scan: 3, notes: "" }] }),
      reg(1926, 1, { notes: "0 mariage", mariages: [divorce] }),
    ],
  };
  const a = analyser(donnees);
  assert.equal(a.nbMariages, 2);
  assert.equal(a.nbLignes, 3);
  assert.equal(a.decennies[a.decennies.length - 1].mariages, 2);
  assert.deepEqual(a.sansMariage.map((r) => r.annee), [1926]);
  const rectif = { registres: [reg(1917, 2, { mariages: [{ notes: "!! Rectification mariage 1880" }, { notes: "" }] })] };
  assert.equal(analyser(rectif).nbMariages, 1);
  assert.equal(analyser(rectif).nbLignes, 2);
});

test("les données exportées par l'application MVC se lisent", () => {
  const dornas = JSON.parse(readFileSync(new URL("../src/_data/mariages/dornas.json", import.meta.url), "utf8"));
  const a = analyser(dornas);
  assert.equal(a.nbMariages, a.decennies.reduce((n, t) => n + t.mariages, 0));
  assert.ok(a.nbLignes >= a.nbMariages);
  assert.match(graphiqueDecennal(a.decennies), /^<svg[\s\S]*<\/svg>$/);
});

test("communes : liste alphabétique avec la période couverte et la dernière mise à jour", () => {
  const donnees = (nom, slug, annees, misAJourLe) => ({
    commune: { id: slug, nom, slug },
    misAJourLe,
    registres: annees.map((a) => reg(a, 1)),
  });
  const c = communes({
    dornas: donnees("Dornas", "dornas", [1803, 1804, 1932], "2026-12-10"),
    "saint-martial": donnees("Saint-Martial", "saint-martial", [1913, 1932], "2026-12-11"),
    ancien: donnees("Alboussière", "alboussiere", [1850], "2026-01-01"),
  });
  assert.deepEqual(c.liste.map((x) => x.nom), ["Alboussière", "Dornas", "Saint-Martial"]);
  assert.deepEqual([c.liste[1].premiereAnnee, c.liste[1].derniereAnnee], [1803, 1932]);
  assert.equal(c.liste[2].slug, "saint-martial");
  assert.equal(c.misAJourLe, "2026-12-11");
});
