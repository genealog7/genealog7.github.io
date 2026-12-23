import test from "node:test";
import assert from "node:assert/strict";
import { analyserNaissances, miseAJourGlobale, nbNaissancesDe, sexeLibelle } from "../lib/naissances.js";
import { decennies, graphiqueDecennal } from "../lib/mariages.js";

const reg = (annee, n, extra = {}) => ({
  annee,
  complet: true,
  url: "",
  notes: "",
  naissances: Array.from({ length: n }, (_, i) => ({ acte: i + 1, scan: i + 2, sexe: i % 2 ? "F" : "M" })),
  ...extra,
});

test("sexeLibelle : M / F", () => {
  assert.equal(sexeLibelle("M"), "Garçon");
  assert.equal(sexeLibelle("F"), "Fille");
  assert.equal(sexeLibelle(""), "");
});

test("analyserNaissances : totaux, période, années sans naissance, décennies", () => {
  const donnees = {
    registres: [
      reg(1913, 11),
      reg(1914, 14),
      reg(1915, 0, { notes: "0 naissance", url: "https://archives.ardeche.fr/ark:/1/daogrp/0/1/" }),
      reg(1923, 8),
      reg(1924, 0, { url: "javascript:alert(1)" }),
    ],
  };
  const a = analyserNaissances(donnees);
  assert.equal(a.nbRegistres, 5);
  assert.equal(a.nbNaissances, 33);
  assert.equal(a.premiereAnnee, 1913);
  assert.equal(a.derniereAnnee, 1924);
  assert.deepEqual(a.sansNaissance, [
    { annee: 1915, notes: "0 naissance", url: "https://archives.ardeche.fr/ark:/1/daogrp/0/1/" },
    { annee: 1924, notes: "", url: "" }, // une URL qui n'est pas http(s) n'est jamais un lien
  ]);
  // 1913-1922 puis 1923-1932
  assert.deepEqual(a.decennies.map((t) => [t.label, t.naissances]), [["1913–1922", 25], ["1923–1932", 8]]);
  assert.equal(a.decennies[0].mariages, undefined);
});

test("decennies : par défaut on compte toujours les mariages", () => {
  const t = decennies([{ annee: 1803, mariages: [{ notes: "" }, { notes: "!! Divorce" }] }]);
  assert.deepEqual(t, [{ debut: 1803, fin: 1812, label: "1803–1812", mariages: 1 }]);
});

test("nbNaissancesDe", () => {
  assert.equal(nbNaissancesDe(reg(1913, 4)), 4);
});

test("graphiqueDecennal pour les naissances : champ et mot propres", () => {
  const tables = decennies([reg(1913, 11), reg(1923, 8)], { cle: "naissances", compter: nbNaissancesDe });
  const svg = graphiqueDecennal(tables, "Naissances au Chambon", { cle: "naissances", mot: "naissance" });
  assert.match(svg, /1913–1922 : 11 naissances/);
  assert.match(svg, /1923–1932 : 8 naissances/);
  assert.doesNotMatch(svg, /mariage/);
  // un seul acte : singulier
  const un = graphiqueDecennal(decennies([reg(1913, 1)], { cle: "naissances", compter: nbNaissancesDe }), "x", { cle: "naissances", mot: "naissance" });
  assert.match(un, /1913–1922 : 1 naissance</);
});

test("miseAJourGlobale : date la plus récente de tous les jeux, un jeu absent est ignoré", () => {
  const mariages = { a: { misAJourLe: "2026-12-12" }, b: { misAJourLe: "2026-12-01" } };
  const naissances = { c: { misAJourLe: "2026-12-20" } };
  assert.equal(miseAJourGlobale([mariages, naissances]), "2026-12-20");
  assert.equal(miseAJourGlobale([mariages, undefined]), "2026-12-12");
  assert.equal(miseAJourGlobale([undefined, undefined]), "");
});

test("rectification (notes « !! ») : un acte du registre, mais pas une naissance dans le graphique", () => {
  const registres = [
    reg(1913, 0, { naissances: [{ notes: "" }, { notes: "!! Jugement de rectification" }, { notes: "(Jean + Rose Faure) !! Désaveu de paternité" }, { notes: "Jumeau !" }] }),
    reg(1914, 0, { naissances: [{ notes: "!! Ordonnance de rectification" }] }),
  ];
  const a = analyserNaissances({ registres });
  assert.equal(a.decennies[0].naissances, 2);
  // Le reste ne change pas : total des actes, et 1914 n'est pas une année « sans naissance »
  assert.equal(a.nbNaissances, 5);
  assert.deepEqual(a.sansNaissance, []);
});

test("naissance tardive : comptée sur son année de naissance, seulement si ce registre est publié", () => {
  const tardive = { date: "1906-08-21", notes: "Jugement déclaratif de naissance" };
  const r1925 = reg(1925, 0, { naissances: [tardive, { date: "1924-12-31" }, { date: "1925-03-02" }] });
  const sans = analyserNaissances({ registres: [r1925] });
  assert.deepEqual(sans.decennies.map((t) => [t.debut, t.naissances]), [[1923, 2]]);
  // Avec le registre de 1906 ; la table 1913-1922, sans aucun registre, n'apparaît pas
  const avec = analyserNaissances({ registres: [reg(1906, 0), r1925] });
  assert.deepEqual(avec.decennies.map((t) => [t.debut, t.naissances]), [[1903, 1], [1923, 2]]);
  assert.equal(avec.nbNaissances, 3);
});
