// Moteur de la recherche générale : noms « flous » (variantes d'orthographe, erreurs de lecture)
// et jokers (DUP*, *OND, SOU*AND, FA?RE).
//
// Module sans dépendance, utilisé tel quel :
//   - par les tests (test/recherche.test.js),
//   - par le navigateur (recopié dans _site/js/recherche.js par eleventy.config.js).
//
// Un nom retenu par la recherche a un « niveau », du plus sûr au plus incertain :
//   0 identique (aux accents, majuscules et apostrophes près)
//   1 équivalence déclarée à la main (src/_data/equivalences.json)
//   2 se prononce pareil (clé phonétique identique) : LAFFONT / LAFONT, FRAISSE / FRAYSSE
//   3 proche : une lettre d'écart, en comptant à moitié les confusions de lecture
//     courantes dans les vieux actes (u/v, u/n, c/e, l/t...) : FAURE / FAVRE
//   4 correspond au motif avec jokers

export const NIVEAU = { IDENTIQUE: 0, EQUIVALENT: 1, PHONETIQUE: 2, PROCHE: 3, MOTIF: 4 };

// Les noms sont parfois saisis "ABRIGEON (D')" : la particule entre parenthèses revient devant le nom
// (-> D'ABRIGEON) ; toute autre remarque entre parenthèses est ignorée ("MATHON (DEMOISELLE)" -> MATHON).
const PARTICULE = /^(D['’]|DE LA|DE|DU|DES|LES|LE|LA)$/i;
export function sansParentheses(texte) {
  let particules = "";
  const reste = texte.replace(/\s*\(([^)]*)\)/g, (_, dedans) => {
    if (PARTICULE.test(dedans.trim())) particules += /['’]\s*$/.test(dedans) ? dedans.trim() : `${dedans.trim()} `;
    return " ";
  });
  return particules + reste;
}

// "Béal" -> "BEAL", "D'Abrigeon" -> "DABRIGEON" : majuscules A-Z uniquement
export const lettres = (s) =>
  sansParentheses(String(s ?? ""))
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toUpperCase()
    .replace(/Œ/g, "OE")
    .replace(/Æ/g, "AE")
    .replace(/[^A-Z]/g, "");

// Clé phonétique d'un nom : deux noms qui se prononcent pareil ont la même clé.
// Règles volontairement simples (graphies françaises courantes) ; la clé n'est jamais affichée.
export function cle(mot) {
  let s = lettres(mot);
  s = s
    .replace(/PH/g, "F")
    .replace(/W/g, "V")
    .replace(/CH/g, "1") // le son « ch » : à part de S et K
    .replace(/GN/g, "N")
    .replace(/QU?/g, "K")
    .replace(/G(?=[EIY])/g, "J")
    .replace(/GU(?=[EIY])/g, "G")
    .replace(/C(?=[EIY])/g, "S")
    .replace(/[CK]/g, "K")
    .replace(/EAU|AU/g, "O")
    .replace(/OU/g, "U")
    .replace(/A[IY]|E[IY]/g, "E")
    .replace(/Y/g, "I")
    .replace(/H/g, "")
    .replace(/(.)\1+/g, "$1") // lettres doubles : LL -> L
    .replace(/(?<=[AEIOU])S(?=[AEIOU])/g, "Z");

  // Fin de mot : « -E » ou « -ES » muets, sinon consonne finale muette (S X Z D T).
  // Un « -ET » reste distinct de la racine : CHAMBONNET ≠ CHAMBON.
  let fin = s;
  if (s.length > 3 && s.endsWith("ES")) fin = s.slice(0, -2);
  else if (s.length > 2 && s.endsWith("E")) fin = s.slice(0, -1);
  else fin = s.replace(/[SXZDT]+$/, "");
  return fin.length >= 2 ? fin : s;
}

// Lettres que l'on prend facilement l'une pour l'autre dans une écriture ancienne :
// remplacer l'une par l'autre ne coûte qu'une demi-faute.
const CONFUSIONS = new Set(["UV", "NU", "CE", "LT", "IJ", "FS", "AO", "IL", "CO"]);
const coutSubstitution = (x, y) => (x === y ? 0 : CONFUSIONS.has(x < y ? x + y : y + x) ? 0.5 : 1);

// Distance d'édition (Damerau-Levenshtein) : insertion, suppression, substitution, échange de
// deux lettres voisines. Si la différence de longueur dépasse `max`, renvoie `max + 1` sans calcul.
export function distance(a, b, max = Infinity) {
  const m = a.length, n = b.length;
  if (Math.abs(m - n) > max) return max + 1;
  const d = Array.from({ length: m + 1 }, (_, i) => {
    const ligne = new Array(n + 1).fill(0);
    ligne[0] = i;
    return ligne;
  });
  for (let j = 0; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      d[i][j] = Math.min(
        d[i - 1][j] + 1,
        d[i][j - 1] + 1,
        d[i - 1][j - 1] + coutSubstitution(a[i - 1], b[j - 1]),
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
    }
  }
  return d[m][n];
}

// ---- Jokers ---------------------------------------------------------------------------

export const estMotif = (saisie) => /[*?]/.test(String(saisie ?? ""));

// "sou*and" -> /^SOU.*AND$/ ; seuls A-Z, * et ? sont conservés (rien à échapper)
export function motifVersRegex(saisie) {
  const p = String(saisie)
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toUpperCase()
    .replace(/[^A-Z*?]/g, "")
    .replace(/\*+/g, "*")
    .replace(/\*/g, ".*")
    .replace(/\?/g, ".");
  return new RegExp(`^${p}$`);
}

// ---- Comparaison de deux mots -----------------------------------------------------------

// Particule au début d'un nom, reconnue seulement si elle est séparée du nom (apostrophe ou espace) :
// "D'ABRIGEON", "LE ROUX", "DE LA ROCHE" mais pas DESSUS, LAFOND ni LEVEQUE.
const PARTICULE_DEBUT = /^(?:D['’]|DE LA\s|DE\s|DU\s|DES\s|LES\s|LE\s|LA\s|L['’])\s*(?=\S)/i;

// Un mot prêt à comparer (calculé une fois par mot, pas à chaque frappe).
// `r` : le même nom sans sa particule initiale (D'ABRIGEON -> ABRIGEON), ou null s'il n'en a pas.
// La particule est facultative : chercher ABRIGEON ou D'ABRIGEON donne la même chose.
export const mot = (texte) => {
  const l = lettres(texte);
  const brut = sansParentheses(String(texte ?? "")).trim();
  const debut = brut.match(PARTICULE_DEBUT);
  const reste = debut ? lettres(brut.slice(debut[0].length)) : "";
  return { l, k: cle(l), r: reste.length >= 3 && reste !== l ? { l: reste, k: cle(reste) } : null };
};

// equivalences = { noms: [["BRUGIERE", "BRUYERE"], ...], separes: [["CHAMBON", "CHAMBONNET"], ...] }
//   noms    : variantes que la phonétique ne relie pas ; les groupes se comparent par clé phonétique,
//             donc BRUGIERRE ou BRUGIÈRES retrouvent aussi BRUYERE
//   separes : noms que la phonétique ou la tolérance rapprochent à tort, à ne jamais mélanger
export function creerComparateur(equivalences = {}) {
  const groupes = (equivalences.noms ?? []).map((g) => new Set(g.map(cle)));
  const separes = new Set(
    (equivalences.separes ?? []).flatMap(([a, b]) => [`${lettres(a)}|${lettres(b)}`, `${lettres(b)}|${lettres(a)}`]),
  );

  // Niveau de ressemblance de deux formes (`{ l, k }`), ou null s'ils ne se ressemblent pas
  function niveauFormes(q, n) {
    if (q.l === n.l) return NIVEAU.IDENTIQUE;
    if (groupes.some((g) => g.has(q.k) && g.has(n.k))) return NIVEAU.EQUIVALENT;
    if (separes.has(`${q.l}|${n.l}`)) return null;
    if (q.k === n.k) return NIVEAU.PHONETIQUE;
    // Tolérance : pas sur les noms très courts (trop de faux rapprochements)
    if (Math.min(q.l.length, n.l.length) >= 4) {
      if (distance(q.l, n.l, 1) <= 1) return NIVEAU.PROCHE;
      if (Math.min(q.k.length, n.k.length) >= 4 && distance(q.k, n.k, 1) <= 1) return NIVEAU.PROCHE;
    }
    return null;
  }

  // Niveau de ressemblance de `n` avec la requête `q` (deux `mot()`), ou null : on essaie aussi
  // les formes sans particule, et on garde le meilleur niveau.
  return function niveau(q, n) {
    let meilleur = niveauFormes(q, n);
    for (const [a, b] of [[q.r, n], [q, n.r], [q.r, n.r]]) {
      if (!a || !b) continue;
      const nv = niveauFormes(a, b);
      if (nv !== null && (meilleur === null || nv < meilleur)) meilleur = nv;
    }
    return meilleur;
  };
}

// ---- Index ----------------------------------------------------------------------------------
// Format de l'index (généré par lib/index-recherche.js) :
//   { communes: [{slug, nom}], equivalences, lignes: [[commune, annee, acte, date, nom1, prenoms1,
//     nom2, prenoms2, notes, lienActe, complet], ...] }   (commune = position dans `communes`)

const SEPARATEURS = /[\s'’-]+/;

export function preparer(index) {
  const niveau = creerComparateur(index.equivalences);

  // Un seul nom de famille par « forme sans accent » : BEAL et BÉAL forment un même nom
  const noms = new Map();
  const compter = (brut) => {
    const m = mot(brut);
    if (!m.l) return m;
    let fiche = noms.get(m.l);
    if (!fiche) noms.set(m.l, (fiche = { ...m, n: 0, formes: new Map() }));
    fiche.n++;
    // "DABRIGEON" (sans apostrophe) et "D'ABRIGEON" forment un seul nom : la particule reconnue sur
    // l'une des écritures vaut pour toutes
    if (!fiche.r && m.r) fiche.r = m.r;
    fiche.formes.set(brut, (fiche.formes.get(brut) ?? 0) + 1);
    return m;
  };

  const lignes = index.lignes.map(([c, annee, acte, date, nom1, prenoms1, nom2, prenoms2, notes, lien, complet]) => ({
    c, annee, acte, date, nom1, prenoms1, nom2, prenoms2, notes, lien, complet: !!complet,
    // Pour chaque époux : son nom, et chaque mot de ses prénoms ("Jean Pierre" -> JEAN, PIERRE)
    p: [
      { nom: compter(nom1), prenoms: prenoms1.split(SEPARATEURS).filter(Boolean).map(mot) },
      { nom: compter(nom2), prenoms: prenoms2.split(SEPARATEURS).filter(Boolean).map(mot) },
    ],
  }));

  for (const fiche of noms.values()) {
    // Graphie la plus fréquente, pour l'affichage
    fiche.label = [...fiche.formes].sort((a, b) => b[1] - a[1])[0][0];
  }
  return { communes: index.communes, lignes, noms, niveau };
}

// ---- Recherche ------------------------------------------------------------------------------

// Noms de famille de l'index qui correspondent à la saisie, du plus sûr au plus incertain :
// [{ l, label, n, niveau }]. Sans joker, le niveau PROCHE est toujours calculé : à l'appelant
// de décider s'il l'inclut ou le propose seulement.
export function trouverNoms(prep, saisie) {
  const trouves = [];
  if (estMotif(saisie)) {
    const re = motifVersRegex(saisie);
    for (const f of prep.noms.values()) if (re.test(f.l)) trouves.push({ ...f, niveau: NIVEAU.MOTIF });
  } else {
    const q = mot(saisie);
    if (!q.l) return [];
    for (const f of prep.noms.values()) {
      const niveau = prep.niveau(q, f);
      if (niveau !== null) trouves.push({ ...f, niveau });
    }
  }
  return trouves.sort((a, b) => a.niveau - b.niveau || b.n - a.n || a.l.localeCompare(b.l));
}

// Une saisie de prénoms ("Jean Pierre", "Rég*") : chaque mot doit correspondre à un des prénoms.
// Même moteur que pour les noms ; `tolerance` ajoute le niveau PROCHE.
function prenomsCorrespondent(mots, prenoms, niveau, tolerance) {
  return mots.every((q) =>
    prenoms.some((p) => {
      if (q.re) return q.re.test(p.l);
      const nv = niveau(q, p);
      return nv !== null && (nv < NIVEAU.PROCHE || tolerance);
    }),
  );
}

// Lignes qui répondent aux critères :
//   noms      Set des formes (`l`) de noms retenus, ou null si aucun nom n'est demandé
//   prenom    saisie des prénoms ("" si aucune)
//   tolerance inclure les prénoms proches
//   commune   position de la commune dans prep.communes, ou null
//   de, a     bornes d'année, ou null
// Renvoie [{ ligne, trouve: [bool, bool] }] : `trouve` dit lequel des deux époux correspond.
export function filtrer(prep, { noms = null, prenom = "", tolerance = false, commune = null, de = null, a = null }) {
  const mots = String(prenom).split(SEPARATEURS).filter(Boolean).map((s) => (estMotif(s) ? { re: motifVersRegex(s) } : mot(s)));
  const resultats = [];

  for (const ligne of prep.lignes) {
    if (commune !== null && ligne.c !== commune) continue;
    if (de !== null && ligne.annee < de) continue;
    if (a !== null && ligne.annee > a) continue;

    const trouve = ligne.p.map(
      (p) =>
        (!noms || noms.has(p.nom.l)) &&
        (mots.length === 0 || prenomsCorrespondent(mots, p.prenoms, prep.niveau, tolerance)),
    );
    if (trouve[0] || trouve[1]) resultats.push({ ligne, trouve });
  }

  return resultats.sort(
    (x, y) => x.ligne.date.localeCompare(y.ligne.date) || x.ligne.c - y.ligne.c || x.ligne.acte - y.ligne.acte,
  );
}
