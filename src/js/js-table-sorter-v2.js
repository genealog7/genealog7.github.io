// Vanilla JS table sorter
// Usage : <table class="table-sorter"> avec <th data-sort="string|numeric|date">
// Pour les dates, <th data-sort="date" data-sort-format="yyyy-mm-dd"> (défaut : dd/mm/yyyy ; yy accepté)

(() => {
    "use strict";

    const collator = new Intl.Collator(document.documentElement.lang || "en", {
        sensitivity: "accent", // ignore la casse, pas les accents
        numeric: true,         // tri "naturel" : "Lot 2" avant "Lot 10"
    });

    // Pour chaque type de données : comment transformer le texte d'une cellule
    // en une valeur comparable.
    const parsers = {
        string: (text) => text,
        numeric: (text) => parseFloat(text),
        date: (text, format = "dd/mm/yyyy") => {
            // Le format (ex. "dd/mm/yyyy", "yyyy-mm-dd" ou "dd/mm/yy") dit dans quel ordre
            // se trouvent le jour (dd), le mois (mm) et l'année (yyyy ou yy)
            const tokens = format.toLowerCase().split(/\W+/);
            const values = text.trim().split(/\W+/);
            const get = (token) => Number(values[tokens.indexOf(token)]);
            // Année sur 2 chiffres : 70-99 → 19xx, 00-69 → 20xx
            const yy = get("yy");
            const annee = tokens.includes("yyyy") ? get("yyyy") : yy + (yy < 70 ? 2000 : 1900);
            return Date.UTC(annee, get("mm") - 1, get("dd"));
        },
    };

    // Comparaison de deux valeurs (texte ou nombre)
    const compare = (a, b) =>
        typeof a === "string" ? collator.compare(a, b) : (a > b) - (a < b);

    function sortBy(th) {
        const parse = parsers[th.dataset.sort];
        const index = th.cellIndex;
        const tbody = th.closest("table").tBodies[0];

        // Tri croissant au premier clic, puis on alterne
        // (aria-sort est aussi annoncé par les lecteurs d'écran, et utilisable en CSS)
        const asc = th.getAttribute("aria-sort") !== "ascending";
        th.parentNode.querySelectorAll("th").forEach((h) => h.removeAttribute("aria-sort"));
        th.setAttribute("aria-sort", asc ? "ascending" : "descending");

        // Valeur de tri d'une ligne ; les valeurs invalides (NaN) passent en premier
        const value = (row) => {
            const v = parse(row.cells[index].textContent, th.dataset.sortFormat);
            return Number.isNaN(v) ? -Infinity : v;
        };

        const rows = [...tbody.rows].sort(
            (a, b) => (asc ? 1 : -1) * compare(value(a), value(b))
        );

        // append() déplace les lignes existantes (sans les recréer)
        tbody.append(...rows);
    }

    document.querySelectorAll("table.table-sorter thead th[data-sort]").forEach((th) => {
        if (th.dataset.sort in parsers) {
            th.addEventListener("click", () => sortBy(th));
        }
    });
})();

/*

table.table-sorter th[data-sort] {
    cursor: pointer;
    user-select: none;
}

table.table-sorter th[data-sort]::after {
    content: " ⇅";
    opacity: 0.3;
}

table.table-sorter th[aria-sort] {
    background: #eef3fb;
}
table.table-sorter th[aria-sort]::after {
    opacity: 1;
}
table.table-sorter th[aria-sort="ascending"]::after {
    content: " ▲";
}
table.table-sorter th[aria-sort="descending"]::after {
    content: " ▼";
}

*/
