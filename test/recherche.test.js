import test from "node:test";
import assert from "node:assert/strict";
import { NIVEAU, cle, creerComparateur, distance, estMotif, filtrer, lettres, mot, motifVersRegex, preparer, trouverNoms } from "../lib/recherche.js";
import { indexRecherche } from "../lib/index-recherche.js";

const comparateur = creerComparateur({ noms: [["BRUGIERE", "BRUYERE"]], separes: [["MOREL", "MAUREL"]] });
const niveau = (a, b) => comparateur(mot(a), mot(b));

test("lettres : accents, apostrophes, casse", () => {
  assert.equal(lettres("Béal"), "BEAL");
  assert.equal(lettres("D'Abrigeon"), "DABRIGEON");
  assert.equal(lettres("Lévêque"), "LEVEQUE");
  assert.equal(lettres("ABRIGEON (D')"), "DABRIGEON"); // particule entre parenthèses : devant le nom
  assert.equal(lettres("ROCHE (DE LA)"), "DELAROCHE");
  assert.equal(lettres("MATHON (DEMOISELLE)"), "MATHON"); // autre remarque : ignorée
});

test("même prononciation : variantes d'orthographe", () => {
  for (const [a, b] of [
    ["LAFOND", "LAFFONT"], ["LAFOND", "LAFONT"], ["LAFON", "LAFFONT"],
    ["FRAISSE", "FRAYSSE"], ["BRUGIERE", "BRUGIERRE"], ["BRUGIÈRE", "BRUGIÈRES"],
    ["AYMARD", "EYMARD"], ["AIMARD", "AYMARD"], ["TEYSSIER", "TEISSIER"],
    ["HAON", "HAOND"], ["DALLARD", "DALARD"], ["COURTIAL", "COURTHIAL"], ["DUFOUR", "DUFFOURSS"],
  ]) {
    assert.equal(cle(a), cle(b), `${a} / ${b}`);
    assert.ok(niveau(a, b) !== null && niveau(a, b) <= NIVEAU.PHONETIQUE, `${a} / ${b}`);
  }
});

test("prénoms : orthographes rapprochées, mais pas masculin/féminin ni faux amis", () => {
  const pn = creerComparateur({}, { prenoms: true });
  const niv = (a, b) => pn(mot(a), mot(b));
  for (const [a, b] of [["HENRY", "HENRI"], ["REMY", "REMI"], ["FANNY", "FANY"], ["HIPPOLYTE", "HYPPOLITE"], ["MAGDELEINE", "MAGDELAINE"], ["MADELEINE", "MAGDELEINE"], ["MADELAINE", "MAGDELAINE"], ["CIPRIEN", "CYPRIEN"], ["PHILIPPE", "PHILIPE"], ["Catherine", "Cathérine"]]) {
    assert.ok(niv(a, b) !== null && niv(a, b) <= NIVEAU.PHONETIQUE, `${a} / ${b}`);
  }
  for (const [a, b] of [["JEAN", "JEANNE"], ["ADRIEN", "ADRIENNE"], ["MARCEL", "MARCELLE"], ["JUSTIN", "JUSTINE"], ["ANNE", "ANAIS"], ["VICTORIN", "VICTORINE"], ["GERMAIN", "GERMAINE"]]) {
    assert.ok(niv(a, b) === null || niv(a, b) === NIVEAU.PROCHE, `${a} / ${b} ne doivent pas être rapprochés d'office`);
  }
  // « e » muet après « i » : Phanie, Fanie, Fannie, Fany et Fanny se rapprochent tous, dans les deux sens
  const fany = ["Phanie", "Fanie", "Fannie", "Fany", "Fanny"];
  for (const a of fany) for (const b of fany) {
    assert.ok(niv(a, b) !== null && niv(a, b) <= NIVEAU.PHONETIQUE, `${a} / ${b}`);
  }
  assert.ok(niv("Marie", "Mary") <= NIVEAU.PHONETIQUE);
  // Pour un nom de famille, la fin de mot reste ignorée
  assert.equal(niveau("LACOUR", "LACOURT"), NIVEAU.PHONETIQUE);
});

test("noms différents : pas de rapprochement phonétique", () => {
  for (const [a, b] of [["CHAMBON", "CHAMBONNET"], ["PEYRON", "PEYRONNET"], ["REDON", "REDONNET"], ["VIAL", "VIALLET"], ["FAURE", "FARGE"]]) {
    assert.notEqual(cle(a), cle(b), `${a} / ${b}`);
  }
});

test("tolérance d'une lettre, confusions de lecture comptées à moitié", () => {
  assert.equal(niveau("FAURE", "FAVRE"), NIVEAU.PROCHE); // u/v
  assert.equal(niveau("CHAUSSINAND", "CHAUSSINAUD"), NIVEAU.PROCHE); // n/u
  assert.equal(niveau("BRUGIERE", "BRUGERE"), NIVEAU.PROCHE);
  assert.equal(niveau("FAURE", "DESSUS"), null);
  assert.equal(niveau("ROS", "ROZ"), NIVEAU.PHONETIQUE); // court : pas de tolérance, mais phonétique oui
  assert.equal(niveau("RIOU", "RIEU"), NIVEAU.PROCHE);
  assert.equal(distance("FAURE", "FAVRE"), 0.5);
  assert.equal(distance("ABCD", "ABDC"), 1); // échange de deux lettres
});

test("particule facultative : D'ABRIGEON = ABRIGEON, mais pas DESSUS ni LAFOND", () => {
  assert.equal(niveau("ABRIGEON", "D'ABRIGEON"), NIVEAU.IDENTIQUE);
  assert.equal(niveau("D'ABRIGEON", "ABRIGEON (D')"), NIVEAU.IDENTIQUE);
  assert.equal(niveau("ROUX", "LE ROUX"), NIVEAU.IDENTIQUE);
  assert.equal(niveau("ROCHE", "DE LA ROCHE"), NIVEAU.IDENTIQUE);
  assert.equal(niveau("ABRIGEON", "D'ABRIGON"), NIVEAU.PROCHE);
  assert.equal(niveau("SUS", "DESSUS"), null); // DESSUS n'a pas de particule : pas d'espace ni d'apostrophe
  assert.equal(niveau("FOND", "LAFOND"), null);
  assert.equal(mot("LAFOND").r, null);
  assert.equal(mot("DESSUS").r, null);
  assert.equal(mot("D'ABRIGEON").r.l, "ABRIGEON");
});

test("équivalences déclarées et noms séparés", () => {
  assert.equal(niveau("BRUGIERE", "BRUYERE"), NIVEAU.EQUIVALENT);
  assert.equal(niveau("BRUGIERRE", "BRUYERE"), NIVEAU.EQUIVALENT); // par la phonétique du groupe
  assert.equal(niveau("MOREL", "MAUREL"), null); // même clé phonétique, mais déclarés séparés
  assert.equal(creerComparateur()(mot("MOREL"), mot("MAUREL")), NIVEAU.PHONETIQUE); // sans la déclaration, ils seraient rapprochés
});

test("jokers", () => {
  const re = (p) => motifVersRegex(p);
  assert.ok(estMotif("DUP*") && estMotif("FA?RE") && !estMotif("DUPONT"));
  assert.ok(re("DUP*").test("DUPONT") && re("DUP*").test("DUP") && !re("DUP*").test("LEDUP"));
  assert.ok(re("*OND").test("ABRIGEOND") && !re("*OND").test("ONDE"));
  assert.ok(re("SOU*AND").test("SOUBEYRAND") && !re("SOU*AND").test("SOUBEYRANT"));
  assert.ok(re("FA?RE").test("FAURE") && re("FA?RE").test("FAVRE") && !re("FA?RE").test("FARE"));
  assert.ok(re("Sou*ánd").test("SOUBEYRAND")); // accents et casse ignorés
  assert.ok(!re("A.B").test("AXB")); // le point n'est pas un joker
});

// --- Sur un petit index complet ---
const donnees = {
  dornas: {
    commune: { slug: "dornas", nom: "Dornas" },
    registres: [
      { annee: 1900, complet: true, url: "https://a.fr/x/daogrp/0/1/", mariages: [
        { acte: 1, scan: 2, date: "1900-02-01", nom1: "LAFFONT", prenoms1: "Jean Régis", nom2: "FRAYSSE", prenoms2: "Marie", notes: "" },
        { acte: 2, scan: 3, date: "1900-02-09", nom1: "BRUYERE", prenoms1: "Louis", nom2: "FAURE", prenoms2: "Rose", notes: "" },
      ] },
    ],
  },
  "le-chambon": {
    commune: { slug: "le-chambon", nom: "Le Chambon" },
    registres: [
      { annee: 1910, complet: false, url: "", mariages: [
        { acte: 1, scan: 2, date: "1910-05-02", nom1: "LAFONT", prenoms1: "Pierre", nom2: "FRAISSE", prenoms2: "Régina", notes: "" },
        { acte: 2, scan: 3, date: "1910-06-02", nom1: "FAVRE", prenoms1: "Jean", nom2: "BRUGIÈRE", prenoms2: "Anne", notes: "" },
      ] },
    ],
  },
};
const index = JSON.parse(JSON.stringify(indexRecherche(donnees, { noms: [["BRUGIERE", "BRUYERE"]] })));
const prep = preparer(index);
const formes = (saisie) => trouverNoms(prep, saisie).map((n) => n.l);
const cherche = (crit) => filtrer(prep, crit).map((r) => `${r.ligne.date}`);

test("index : communes triées, lien vers l'acte, registre à vérifier", () => {
  assert.deepEqual(index.communes.map((c) => c.slug), ["dornas", "le-chambon"]);
  assert.equal(index.lignes.length, 4);
  assert.equal(index.lignes[0][9], "https://a.fr/x/daogrp/0/2/");
  assert.equal(index.lignes[2][10], 0);
});

test("trouverNoms : exact, phonétique, proches, équivalences", () => {
  assert.deepEqual(formes("LAFOND"), ["LAFFONT", "LAFONT"]); // plus fréquent d'abord, puis alphabétique
  assert.deepEqual(formes("FRAISSE"), ["FRAISSE", "FRAYSSE"]);
  assert.deepEqual(formes("BRUGIERE"), ["BRUGIERE", "BRUYERE"]);
  const faure = trouverNoms(prep, "FAURE");
  assert.deepEqual(faure.map((n) => [n.l, n.niveau]), [["FAURE", NIVEAU.IDENTIQUE], ["FAVRE", NIVEAU.PROCHE]]);
  assert.deepEqual(formes("LA*"), ["LAFFONT", "LAFONT"]);
  assert.deepEqual(formes("*ONT"), ["LAFFONT", "LAFONT"]);
  assert.deepEqual(formes("ZZZ"), []);
});

test("filtrer : nom, prénom, commune, période", () => {
  const noms = new Set(formes("LAFOND"));
  assert.deepEqual(cherche({ noms }), ["1900-02-01", "1910-05-02"]);
  assert.deepEqual(cherche({ noms, prenom: "Régis" }), ["1900-02-01"]);
  assert.deepEqual(cherche({ noms, prenom: "Rég*" }), ["1900-02-01"]);
  assert.deepEqual(cherche({ noms, commune: 1 }), ["1910-05-02"]);
  assert.deepEqual(cherche({ noms, de: 1905 }), ["1910-05-02"]);
  assert.deepEqual(cherche({ noms, a: 1905 }), ["1900-02-01"]);
  // Le prénom doit appartenir à l'époux qui porte le nom (pas à son conjoint)
  assert.deepEqual(cherche({ noms: new Set(formes("LAFFONT")), prenom: "Marie" }), []);
  // Sans nom : recherche par prénom seul, chez l'époux comme chez l'épouse
  assert.deepEqual(cherche({ prenom: "Marie" }), ["1900-02-01"]);
  // Prénom approché : seulement avec la tolérance
  assert.deepEqual(cherche({ prenom: "Regina" }), ["1910-05-02"]);
  assert.deepEqual(cherche({ prenom: "Reginal" }), []);
  assert.deepEqual(cherche({ prenom: "Reginal", tolerance: true }), ["1910-05-02"]);
});

test("particule reconnue sur une écriture : vaut pour le nom entier", () => {
  const p = preparer({
    communes: [{ slug: "x", nom: "X" }], equivalences: {},
    lignes: [
      [0, 1900, 1, "1900-01-01", "DABRIGEON", "Jean", "FAURE", "Rose", "", "", 1],
      [0, 1900, 2, "1900-01-02", "D'ABRIGEON", "Louis", "FAURE", "Anne", "", "", 1],
    ],
  });
  const trouves = trouverNoms(p, "ABRIGEON");
  assert.deepEqual(trouves.map((n) => [n.l, n.niveau, n.n]), [["DABRIGEON", NIVEAU.IDENTIQUE, 2]]);
});

test("prénoms équivalents : ordre imposé pour Marianne, libre pour Marie Anne / Anne Marie", () => {
  const ligne = (acte, prenoms2) => [0, 1810, acte, `1810-01-${String(acte).padStart(2, "0")}`, "DESSUS", "Jean", "RANC", prenoms2, "", "", 1];
  const p = preparer({
    communes: [{ slug: "x", nom: "X" }],
    equivalences: { prenoms: [["MARIANNE", "MARIANE", "MARIE ANNE"]] },
    lignes: [
      ligne(1, "Marianne"), ligne(2, "Marie Anne"), ligne(3, "Marie-Anne Victoire"), ligne(4, "Anne Marie"),
      ligne(5, "Mariane"), ligne(6, "Marie Louise Anne"), ligne(7, "Marie"), ligne(8, "Anne"), ligne(9, "Victoire Marianne"), ligne(10, "Marie Anaïs"), ligne(11, "Anaïs Marie"),
    ],
  });
  const actes = (prenom, tolerance = false) => filtrer(p, { prenom, tolerance }).map((r) => r.ligne.acte);
  // Marianne : Marianne, Mariane, Marie Anne (dans cet ordre), mais pas Anne Marie ni Marie Louise Anne
  const marianne = [1, 2, 3, 5, 9];
  for (const saisie of ["Marianne", "marianne", "MARIANE"]) assert.deepEqual(actes(saisie), marianne, saisie);
  // Marie Anne, Marie-Anne ou Anne Marie : le groupe Marianne + toute personne ayant ces deux prénoms, dans n'importe quel ordre
  const large = [1, 2, 3, 4, 5, 6, 9];
  for (const saisie of ["Marie Anne", "Marie-Anne", "Anne Marie", "anne-marie"]) assert.deepEqual(actes(saisie), large, saisie);
  assert.ok(marianne.every((a) => large.includes(a))); // le large contient tout ce que trouve Marianne
  // Anaïs n'est pas Anne : la phonétique ne doit pas rapprocher « Marie Anaïs » de Marianne
  assert.ok(!actes("Marianne").includes(10) && !actes("Marianne").includes(11));
  // Un prénom du groupe plus un autre prénom
  assert.deepEqual(actes("Marianne Victoire"), [3, 9]);
  assert.deepEqual(actes("Marie Victoire"), [3]);
  // Marie seule et Anne seule restent ce qu'elles sont
  assert.deepEqual(actes("Marie"), [2, 3, 4, 6, 7, 10, 11]);
  // Sans équivalence déclarée, Marianne ne trouve pas Marie Anne
  const sans = preparer({ communes: [{ slug: "x", nom: "X" }], equivalences: {}, lignes: [ligne(1, "Marianne"), ligne(2, "Marie Anne")] });
  assert.deepEqual(filtrer(sans, { prenom: "Marianne" }).map((r) => r.ligne.acte), [1]);
});

test("filtrer : dit lequel des deux époux correspond", () => {
  const [r] = filtrer(prep, { noms: new Set(["FRAYSSE"]) });
  assert.deepEqual(r.trouve, [false, true]);
});
