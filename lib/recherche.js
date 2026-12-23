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
// `finale: false` (prénoms) garde la fin du mot telle quelle : JEAN ≠ JEANNE, ADRIEN ≠ ADRIENNE,
// ANNE ≠ ANAÏS, alors que pour un nom de famille LACOUR = LACOURT = LACOURTS.
export function cle(mot, { finale = true } = {}) {
  let s = lettres(mot);
  s = s
    .replace(/PH/g, "F")
    .replace(/W/g, "V")
    .replace(/CH/g, "1") // le son « ch » : à part de S et K
    .replace(/GN/g, "N")
    .replace(/GD/g, "D") // « g » muet : MAGDELEINE = MADELEINE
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
  // Prénoms : le « e » final reste (JEAN ≠ JEANNE), sauf après un « i » où il est muet :
  // FANIE = FANY = FANNY, MARIE = MARY (et PHANIE, par le « ph »)
  if (!finale) return s.length > 3 && /IE$/.test(s) ? s.slice(0, -1) : s;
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
  // k : clé phonétique d'un nom de famille ; kp : celle d'un prénom (fin du mot conservée)
  return {
    l, k: cle(l), kp: cle(l, { finale: false }),
    r: reste.length >= 3 && reste !== l ? { l: reste, k: cle(reste), kp: cle(reste, { finale: false }) } : null,
  };
};

// equivalences = { noms: [["BRUGIERE", "BRUYERE"], ...], separes: [["CHAMBON", "CHAMBONNET"], ...] }
//   noms    : variantes que la phonétique ne relie pas ; les groupes se comparent par clé phonétique,
//             donc BRUGIERRE ou BRUGIÈRES retrouvent aussi BRUYERE
//   separes : noms que la phonétique ou la tolérance rapprochent à tort, à ne jamais mélanger
export function creerComparateur(equivalences = {}, { prenoms = false } = {}) {
  // Prénoms : clé `kp`, et ni équivalences ni noms séparés (ceux-ci concernent les noms de famille)
  const K = prenoms ? "kp" : "k";
  const groupes = prenoms ? [] : (equivalences.noms ?? []).map((g) => new Set(g.map(cle)));
  const separes = new Set(
    (prenoms ? [] : equivalences.separes ?? []).flatMap(([a, b]) => [`${lettres(a)}|${lettres(b)}`, `${lettres(b)}|${lettres(a)}`]),
  );

  // Niveau de ressemblance de deux formes (`{ l, k }`), ou null s'ils ne se ressemblent pas
  function niveauFormes(q, n) {
    if (q.l === n.l) return NIVEAU.IDENTIQUE;
    if (groupes.some((g) => g.has(q.k) && g.has(n.k))) return NIVEAU.EQUIVALENT;
    if (separes.has(`${q.l}|${n.l}`)) return null;
    if (q[K] === n[K]) return NIVEAU.PHONETIQUE;
    // Tolérance : pas sur les noms très courts (trop de faux rapprochements)
    if (Math.min(q.l.length, n.l.length) >= 4) {
      if (distance(q.l, n.l, 1) <= 1) return NIVEAU.PROCHE;
      if (Math.min(q[K].length, n[K].length) >= 4 && distance(q[K], n[K], 1) <= 1) return NIVEAU.PROCHE;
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
// Format de l'index (généré par lib/index-recherche.js) : une ligne par PERSONNE et par acte.
//   { communes: [{slug, nom}], equivalences, lignes: [[commune, annee, acte, date, type, nom, prenoms,
//     avec, notes, lienActe, complet], ...] }   (commune = position dans `communes`)
// `type` : M mariage, D divorce, N naissance. `avec` : pour un mariage ou un divorce, « prénoms NOM » du
// conjoint ; vide pour une naissance (dont les notes portent la filiation).
// Un mariage = deux lignes (une par conjoint). Les lignes d'une même personne ne sont pas reliées entre elles.

// Libellés des types, dans l'ordre d'affichage ; [singulier, pluriel]
export const TYPES = { M: ["mariage", "mariages"], D: ["divorce", "divorces"], N: ["naissance", "naissances"] };

// Registre d'où vient un type d'acte : c'est lui qu'on coche dans la recherche. Il n'existe pas de
// registre des divorces : ils sont transcrits dans celui des mariages.
export const registre = (type) => (type === "D" ? "M" : type);

const SEPARATEURS = /[\s'’-]+/;

// ---- Prénoms équivalents (Marianne = Marie Anne) ---------------------------------------------
// equivalences.prenoms = [["MARIANNE", "MARIE ANNE"], ...] : chaque groupe réunit des écritures d'un
// même prénom, sur un ou plusieurs mots. Les mots se comparent exactement (accents et casse ignorés) :
// pas de phonétique ici, elle confondrait ANAÏS et ANNE ; une autre graphie (MARIANE) se déclare
// dans le groupe. Dans les actes, un prénom en plusieurs mots n'est reconnu que dans l'ordre déclaré :
// « Marianne » (ou « Marie Anne ») ne trouve pas un « Anne Marie ». Mais dans la saisie, l'ordre est libre :
// « Marie Anne » ou « Anne Marie » cherchent le groupe (Marianne, Marie Anne) ET, mot à mot, toute personne
// qui a ces deux prénoms dans n'importe quel ordre.
const contient = (liste, sous) => {
  for (let i = 0; i + sous.length <= liste.length; i++) if (sous.every((x, j) => liste[i + j] === x)) return true;
  return false;
};

export function creerGroupesPrenoms(groupes = []) {
  // [{ id, cles: [mot, ...] }] : toutes les variantes, les plus longues d'abord
  const variantes = groupes
    .flatMap((g, id) =>
      g.map((v) => ({ id, cles: String(v).split(SEPARATEURS).filter(Boolean).map(lettres) })),
    )
    .filter((v) => v.cles.length)
    .sort((a, b) => b.cles.length - a.cles.length);

  return {
    // Groupes présents dans les prénoms d'un époux (liste de mots sans accent, dans l'ordre de l'acte)
    de: (cles) => new Set(variantes.filter((v) => contient(cles, v.cles)).map((v) => v.id)),
    // Découpe une saisie en unités : un prénom d'un groupe ({ groupe }, dans un sens ou dans l'autre)
    // ou un mot ordinaire ({ mot })
    decouper(mots) {
      const unites = [];
      const est = (cles, i) => cles.every((k, j) => mots[i + j] && !mots[i + j].re && mots[i + j].l === k);
      for (let i = 0; i < mots.length; ) {
        const v = mots[i].re ? null : variantes.find((v) => est(v.cles, i) || est([...v.cles].reverse(), i));
        if (v) { unites.push({ groupe: v.id }); i += v.cles.length; }
        else unites.push({ mot: mots[i++] });
      }
      return unites;
    },
  };
}

export function preparer(index) {
  const niveau = creerComparateur(index.equivalences);
  const niveauPrenom = creerComparateur({}, { prenoms: true });
  const groupesPrenoms = creerGroupesPrenoms(index.equivalences?.prenoms);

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

  const lignes = index.lignes.map(([c, annee, acte, date, type, nom, prenoms, avec, notes, lien, complet]) => {
    // Le nom de la personne, et chaque mot de ses prénoms ("Jean Pierre" -> JEAN, PIERRE)
    const mots = prenoms.split(SEPARATEURS).filter(Boolean).map(mot);
    const m = compter(nom);
    return {
      c, annee, acte, date, type, nom, prenoms, avec, notes, lien, complet: !!complet,
      p: { nom: m, prenoms: mots, groupes: groupesPrenoms.de(mots.map((x) => x.l)) },
      // Ordre d'affichage : les graphies qui se prononcent pareil côte à côte (DUPOND, DUPONT), puis
      // la graphie, puis les prénoms : les lignes d'une même personne se suivent
      tri: `${m.k} ${m.l} ${mots.map((x) => x.l).join(" ")}`, // lettres A-Z et espaces seulement : comparaison simple
    };
  });

  for (const fiche of noms.values()) {
    // Graphie la plus fréquente, pour l'affichage
    fiche.label = [...fiche.formes].sort((a, b) => b[1] - a[1])[0][0];
  }
  return { communes: index.communes, lignes, noms, niveau, niveauPrenom, decouper: groupesPrenoms.decouper };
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

// Une saisie de prénoms ("Jean Pierre", "Rég*") : chaque unité doit correspondre à la personne, mot à mot
// (n'importe quel ordre) ou, pour un prénom d'un groupe d'équivalence, au groupe (Marianne = Marie Anne).
// Même moteur que pour les noms ; `tolerance` ajoute le niveau PROCHE.
function unitesCorrespondent(unites, personne, niveau, tolerance) {
  return unites.every((u) => {
    if ("groupe" in u) return personne.groupes.has(u.groupe);
    const q = u.mot;
    return personne.prenoms.some((p) => {
      if (q.re) return q.re.test(p.l);
      const nv = niveau(q, p);
      return nv !== null && (nv < NIVEAU.PROCHE || tolerance);
    });
  });
}

// Lignes qui répondent aux critères, dans l'ordre d'affichage (nom, prénoms, date) :
//   noms      Set des formes (`l`) de noms retenus, ou null si aucun nom n'est demandé
//   prenom    saisie des prénoms ("" si aucune)
//   tolerance inclure les prénoms proches
//   commune   position de la commune dans prep.communes, ou null
//   de, a     bornes d'année, ou null
//   types     Set de registres (M mariages et divorces, N naissances), ou null pour tous
// Chaque ligne est une personne : le nom et le prénom cherchés se lisent sur la même ligne.
export function filtrer(prep, { noms = null, prenom = "", tolerance = false, commune = null, de = null, a = null, types = null }) {
  const mots = String(prenom).split(SEPARATEURS).filter(Boolean).map((s) => (estMotif(s) ? { re: motifVersRegex(s) } : mot(s)));
  // Deux lectures de la saisie : mot à mot (n'importe quel ordre), et, si elle contient un prénom d'un
  // groupe d'équivalence (Marianne, Marie Anne), avec ce groupe. Une saisie « Marianne » n'a qu'une lecture
  // utile (le groupe : ordre imposé) ; « Marie Anne » ou « Anne Marie » ajoutent la lecture mot à mot.
  const litterale = mots.map((mot) => ({ mot }));
  const groupee = prep.decouper(mots);
  const lectures = groupee.some((u) => "groupe" in u) ? [litterale, groupee] : [litterale];
  const resultats = [];

  for (const ligne of prep.lignes) {
    if (commune !== null && ligne.c !== commune) continue;
    if (de !== null && ligne.annee < de) continue;
    if (a !== null && ligne.annee > a) continue;
    if (types && !types.has(registre(ligne.type))) continue;
    if (noms && !noms.has(ligne.p.nom.l)) continue;
    if (mots.length && !lectures.some((unites) => unitesCorrespondent(unites, ligne.p, prep.niveauPrenom, tolerance))) continue;
    resultats.push(ligne);
  }

  return resultats.sort(
    (x, y) => (x.tri < y.tri ? -1 : x.tri > y.tri ? 1 : 0) || x.date.localeCompare(y.date) || x.c - y.c || x.acte - y.acte,
  );
}
