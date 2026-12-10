// Vanilla JS table filter
// Source: https://blog.pagesd.info/2019/09/30/rechercher-filtrer-table-javascript/
// Usage : <input data-table="table" data-count="#count"> (data-count est facultatif)

(() => {
    "use strict";

    // Texte normalisé de chaque ligne, calculé une seule fois
    const cache = new WeakMap();

    // " ÉcLair " → "eclair" : sans accents, en minuscules, espaces normalisés
    const normalize = (text) =>
        text
            .normalize("NFD")               // sépare les lettres de leurs accents
            .replace(/\p{Diacritic}/gu, "") // supprime les accents
            .toLocaleLowerCase()
            .replace(/œ/g, "oe")
            .replace(/æ/g, "ae")
            .replace(/\s+/g, " ")
            .trim();

    function filter(input) {
        // Les mots recherchés : une ligne doit tous les contenir
        const terms = normalize(input.value).split(" ").filter(Boolean);

        // L'attribut data-table de l'input identifie la table à filtrer
        const rows = document.querySelectorAll(`${input.dataset.table} tbody tr`);

        let count = 0;
        rows.forEach((row) => {
            if (!cache.has(row)) cache.set(row, normalize(row.textContent));
            const found = terms.every((term) => cache.get(row).includes(term));
            row.style.display = found ? "" : "none";
            if (found) count++;
        });

        // Met à jour le compteur de lignes visibles, s'il y en a un (data-count)
        const counter = input.dataset.count && document.querySelector(input.dataset.count);
        if (counter) counter.textContent = count;
    }

    document.querySelectorAll("input[data-table]").forEach((input) => {
        input.addEventListener("input", () => filter(input));
        // Valeur déjà saisie (ex. navigation arrière) : on relance la recherche
        if (input.value) filter(input);
    });
})();
