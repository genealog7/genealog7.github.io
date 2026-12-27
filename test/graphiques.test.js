import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { graphiqueColonnes, graphiqueLignes, graphiqueSemaines, graphiqueChaleur, pct1, fr1 } from "../lib/graphiques.js";
import { construireSaisons } from "../lib/saisons.js";

test("pct1 / fr1 : virgule décimale", () => {
  assert.equal(fr1(24.1), "24,1");
  assert.equal(pct1(1.2), "1,2 %");
});

test("graphiqueColonnes : une barre et une infobulle par point, valeurs échappées", () => {
  const svg = graphiqueColonnes({
    id: "g-test",
    titre: "T <b>",
    description: "D",
    points: [
      { label: "a", valeur: 3, infobulle: "a : 3", etiquette: "3" },
      { label: "b", valeur: 0, infobulle: "b : 0" },
    ],
    ref: { v: 1, label: "ref" },
  });
  assert.equal((svg.match(/class="g-barre"/g) ?? []).length, 1); // la valeur 0 n'a pas de barre
  assert.equal((svg.match(/<title>/g) ?? []).length, 2);
  assert.match(svg, /T &lt;b&gt;/);
  assert.match(svg, /class="g-ref"/);
  assert.doesNotMatch(svg, /NaN|undefined/);
});

test("graphiqueLignes : une courbe par série, un point par catégorie et par série", () => {
  const svg = graphiqueLignes({
    id: "g-l",
    titre: "T",
    description: "D",
    categories: [{ label: "j" }, { label: "f" }, { label: "m" }],
    series: [
      { nom: "A", classe: "g-serie-0", valeurs: [1, 2, 3] },
      { nom: "B", classe: "g-serie-1", valeurs: [3, 2, 1] },
    ],
  });
  assert.equal((svg.match(/<path class="g-ligne/g) ?? []).length, 2);
  assert.equal((svg.match(/<circle/g) ?? []).length, 6);
  assert.doesNotMatch(svg, /NaN|undefined/);
});

test("graphiqueSemaines et graphiqueChaleur : sans NaN", () => {
  const sem = graphiqueSemaines({ id: "g-s", titre: "T", description: "D", semaines: [{ semaine: -1, n: 10 }, { semaine: 0, n: 0 }, { semaine: 1, n: 1 }] });
  assert.match(sem, /class="g-zone"/);
  assert.doesNotMatch(sem, /NaN|undefined/);
  const ch = graphiqueChaleur({ id: "g-c", titre: "T", description: "D", entetes: ["J", "F"], cases: [{ ligne: "1914", colonne: 0, n: 2, infobulle: "a" }, { ligne: "1914", colonne: 1, n: 0, infobulle: "b" }] });
  assert.equal((ch.match(/<g class="g-colonne">/g) ?? []).length, 2);
  assert.doesNotMatch(ch, /NaN|undefined/);
});

test("saisons : l'article se construit à partir des vraies données agrégées", () => {
  const d = JSON.parse(readFileSync(new URL("../src/_data/analyses/saisons-mariages-20261227.json", import.meta.url), "utf8"));
  const s = construireSaisons(d);
  assert.equal(Object.keys(s.svg).length, 9);
  for (const [nom, svg] of Object.entries(s.svg)) assert.doesNotMatch(svg, /NaN|undefined/, nom);
  assert.equal(d.mois.reduce((n, r) => n + r.total, 0), d.chiffres.total); // les mois somment au total
  assert.equal(d.annees.reduce((n, r) => n + r.n, 0), d.chiffres.total); // les années aussi
  assert.equal(d.chiffres.dornas + d.chiffres.andeol + d.chiffres.martial, d.chiffres.total);
  const c1813 = d.conscription;
  assert.equal(Object.values(c1813.lieux).reduce((n, l) => n + l.n, 0), c1813.total);
  assert.equal(c1813.grille.filter((r) => r.annee === 1813).reduce((n, r) => n + r.n, 0), c1813.total);
  assert.match(s.t.fevPct, /^\d+,\d$/);
  for (const [nom, v] of Object.entries(s.t)) assert.notEqual(v, undefined, nom);
});
