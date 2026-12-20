// Page /recherche/ : interface de lib/recherche.js (copié dans /js/recherche.js par le build).
import { NIVEAU, TYPES, estMotif, filtrer, preparer, trouverNoms } from "./recherche.js";

const form = document.querySelector("#recherche");
const $ = (sel) => document.querySelector(sel);
const LIMITE = 1500; // lignes affichées au maximum (au-delà : on invite à préciser)

const TITRES = {
  [NIVEAU.IDENTIQUE]: "Même nom",
  [NIVEAU.EQUIVALENT]: "Variante déclarée équivalente",
  [NIVEAU.PHONETIQUE]: "Se prononce pareil",
  [NIVEAU.PROCHE]: "Nom proche (une lettre d'écart)",
  [NIVEAU.MOTIF]: "Correspond au motif",
};

function el(tag, attrs = {}, ...enfants) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") e.className = v;
    else if (v !== false && v !== null && v !== undefined) e.setAttribute(k, v === true ? "" : v);
  }
  e.append(...enfants);
  return e;
}

const dateFr = (iso) => iso.split("-").reverse().join("/");
const libelle = (type, n = 1) => { const m = TYPES[type][n > 1 ? 1 : 0]; return m[0].toUpperCase() + m.slice(1); };
const s = (n) => (n > 1 ? "s" : "");
// « 3 301 mariages, 7 divorces et 142 naissances » : actes (un mariage = deux lignes)
function resumeActes(lignes) {
  const nb = {};
  for (const l of lignes) nb[l.type] = (nb[l.type] ?? 0) + 1;
  const phrases = Object.keys(TYPES).filter((t) => nb[t]).map((t) => {
    const n = t === "N" ? nb[t] : nb[t] / 2;
    return `${n.toLocaleString("fr-FR")} ${TYPES[t][n > 1 ? 1 : 0]}`;
  });
  return phrases.length > 1 ? `${phrases.slice(0, -1).join(", ")} et ${phrases.at(-1)}` : phrases[0] ?? "";
}
const entier = (valeur) => (/^\d{3,4}$/.test(valeur.trim()) ? Number(valeur) : null);

let prep, dernierNom = null;
// Choix faits à la main sur les pastilles (nom -> coché ou non), pour la saisie en cours :
// ils l'emportent sur le réglage par défaut (cochés d'office, sauf les noms proches)
const choix = new Map();
let dernierTolerance = false;

async function demarrer() {
  try {
    const rep = await fetch(form.dataset.index);
    if (!rep.ok) throw new Error(rep.status);
    prep = preparer(await rep.json());
  } catch (e) {
    $("#etat").textContent = "Impossible de charger l'index de recherche.";
    return;
  }

  // Communes et types d'actes proposés : ceux de l'index
  form.elements.c.append(...prep.communes.map((c) => el("option", { value: c.slug }, c.nom)));
  const presents = Object.keys(TYPES).filter((t) => prep.lignes.some((l) => l.type === t));
  $("#types").replaceChildren(...presents.map((t) =>
    el("label", {}, el("input", { type: "checkbox", name: "ty", value: t, checked: true }), " ", libelle(t, 2))));
  $("#types-ligne").hidden = presents.length < 2;

  // Valeurs de l'adresse (lien partagé, retour arrière)
  const params = new URLSearchParams(location.search);
  for (const nom of ["q", "p", "c", "de", "a"]) if (params.has(nom)) form.elements[nom].value = params.get(nom);
  form.elements.t.checked = params.get("t") === "1";
  if (params.has("ty")) {
    const voulus = params.get("ty").split(",");
    for (const c of $("#types").querySelectorAll("input")) c.checked = voulus.includes(c.value);
  }

  form.addEventListener("input", () => rechercher());
  form.addEventListener("submit", (e) => { e.preventDefault(); rechercher(); });
  rechercher();
}

// `garderPuces` : ne pas redessiner les pastilles (on vient de cliquer sur l'une d'elles : le clavier garde le focus)
function rechercher({ garderPuces = false } = {}) {
  const f = form.elements;
  const q = f.q.value.trim(), p = f.p.value.trim();
  const tolerance = f.t.checked;
  const commune = f.c.value ? prep.communes.findIndex((c) => c.slug === f.c.value) : null;
  const de = entier(f.de.value), a = entier(f.a.value);
  // Types cochés ; tous cochés (ou aucun) = pas de filtre
  const cases = [...$("#types").querySelectorAll("input")];
  const coches = cases.filter((c) => c.checked).map((c) => c.value);
  const types = coches.length && coches.length < cases.length ? new Set(coches) : null;

  // Adresse partageable (sans recharger la page)
  const params = new URLSearchParams();
  for (const [nom, v] of [["q", q], ["p", p], ["c", f.c.value], ["de", f.de.value], ["a", f.a.value], ["t", tolerance ? "1" : ""], ["ty", types ? coches.join(",") : ""]]) {
    if (v) params.set(nom, v);
  }
  history.replaceState(null, "", params.size ? `?${params}` : location.pathname);

  if (!q && !p) {
    $("#noms").hidden = $("#resultats").hidden = true;
    $("#etat").textContent = `${resumeActes(prep.lignes)} indexés dans ${prep.communes.length} commune${s(prep.communes.length)}. Saisissez un nom ou un prénom.`;
    return;
  }
  $("#etat").textContent = "";

  // --- Noms trouvés ---
  let noms = null;
  if (q) {
    if (q !== dernierNom || tolerance !== dernierTolerance) { choix.clear(); dernierNom = q; dernierTolerance = tolerance; }
    const candidats = trouverNoms(prep, q);
    // Cochés d'office : même nom, même prononciation, motif. Les noms proches ne le sont que si la case
    // « cocher d'office les noms proches » l'est. Un clic sur une pastille l'emporte sur tout cela.
    const coche = (n) => choix.get(n.l) ?? (tolerance || n.niveau !== NIVEAU.PROCHE);
    if (!garderPuces) afficherNoms(candidats, coche, q);
    noms = new Set(candidats.filter(coche).map((n) => n.l));
  } else {
    $("#noms").hidden = true;
    $("#puces").replaceChildren();
    dernierNom = null;
  }

  // --- Personnes ---
  const trouves = q && noms.size === 0 ? [] : filtrer(prep, { noms, prenom: p, tolerance, commune, de, a, types });
  afficherPersonnes(trouves, { nom: !!q, prenom: !!p });
}

function afficherNoms(candidats, coche, q) {
  // Un seul nom, identique à la saisie : rien à expliquer
  const seul = candidats.length === 1 && candidats[0].niveau === NIVEAU.IDENTIQUE;
  $("#noms").hidden = seul || candidats.length === 0;

  $("#puces").replaceChildren(
    ...candidats.map((n) => {
      const case_ = el("input", { type: "checkbox", checked: coche(n) });
      case_.addEventListener("change", () => {
        choix.set(n.l, case_.checked);
        rechercher({ garderPuces: true });
      });
      const proche = n.niveau === NIVEAU.PROCHE;
      return el("li", {}, el("label", { class: `puce${proche ? " puce--proche" : ""}`, title: TITRES[n.niveau] },
        case_, " ", el("span", {}, n.label), " ", el("small", {}, `${n.n}`)));
    }),
  );

  const proches = candidats.some((n) => n.niveau === NIVEAU.PROCHE);
  const phrases = estMotif(q)
    ? ["Noms qui correspondent au motif. Décochez ceux qui ne vous intéressent pas."]
    : [
        "Les noms cochés (fond bleu clair) sont retenus d'office : même nom ou même prononciation.",
        ...(proches ? ["Les noms sur fond blanc, à bord bleu, sont seulement proches (une lettre d'écart, par exemple FAURE / FAVRE) : cochez-les pour les ajouter à la recherche."] : []),
      ];
  $("#explication").textContent = phrases.join(" ");
}

// `cherche` : ce qui a été saisi (nom, prénom) ; seules ces cellules sont mises en valeur
function afficherPersonnes(trouves, cherche) {
  const tbody = $("#table-resultats tbody");
  const affiches = trouves.slice(0, LIMITE);
  const nbCommunes = new Set(trouves.map((l) => l.c)).size;

  for (const th of document.querySelectorAll("#table-resultats thead th")) th.removeAttribute("aria-sort");

  tbody.replaceChildren(
    ...affiches.map((l) => {
      const commune = prep.communes[l.c];
      const page = l.type === "N" ? "naissances" : "mariages";
      const lien = l.lien
        ? el("a", { href: l.lien, target: "_blank", rel: "noopener noreferrer", class: "acte", title: "Voir l'acte sur le site des Archives", "aria-label": `Voir l'acte n° ${l.acte} de ${l.annee} sur le site des Archives` }, $("#icone-acte").content.cloneNode(true))
        : "";
      // Détail : « avec Pierre MARTIN » pour un mariage ou un divorce, puis les notes (la filiation pour une naissance)
      const detail = [
        l.complet ? "" : el("span", { class: "badge", title: "Registre pas encore relu" }, "à vérifier"),
        l.complet || !(l.avec || l.notes) ? "" : " ",
        l.avec ? `avec ${l.avec}` : "",
        l.avec && l.notes ? " · " : "",
        l.notes,
      ];
      return el("tr", {},
        el("td", {}, el("a", { href: `${form.dataset.base}${commune.slug}/${page}/` }, commune.nom)),
        el("td", {}, dateFr(l.date)),
        el("td", {}, libelle(l.type)),
        el("td", { class: cherche.nom ? "trouve" : false }, l.nom),
        el("td", { class: cherche.prenom ? "trouve" : false }, l.prenoms),
        el("td", {}, ...detail),
        el("td", {}, lien),
      );
    }),
  );

  $("#compte").textContent = trouves.length === 0
    ? "Aucun résultat."
    : `${trouves.length} résultat${s(trouves.length)} dans ${nbCommunes} commune${s(nbCommunes)}`
      + (trouves.length > LIMITE ? ` (les ${LIMITE} premiers sont affichés : précisez la recherche)` : "") + ".";
  $("#resultats").hidden = false;
  $("#table-resultats").hidden = trouves.length === 0;
}

demarrer();
