/**
 * Shared SearchBar component for Themadhood.
 *
 * This module owns reusable search input creation, text normalization, and
 * matching. Page-specific data loading and result rendering belong to the
 * page that imports it.
 *
 * Example:
 *   const search = CreateSearchBar({
 *       container: document.querySelector("#search"),
 *       label: "Search",
 *       placeholder: "Search anything",
 *       onSearch: query => RenderResults(query)
 *   });
 *
 *   const matches = SearchRecords(records, search.GetValue(), {
 *       fields: ["title", "description", "searchText"]
 *   });
 *
 * No server calls or site-specific branching are performed here.
 */

/** Normalize spelling and spacing for case-insensitive searches. */
export function NormalizeSearchText(value) {
    return String(value ?? "")
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLocaleLowerCase()
        .replace(/\s+/g, " ")
        .trim();
}

/** Safely collect text from strings, arrays, and nested record objects. */
export function CollectSearchText(value) {
    if (typeof value === "string" || typeof value === "number") {
        return String(value);
    }

    if (Array.isArray(value)) {
        return value.map(CollectSearchText).filter(Boolean).join(" ");
    }

    if (value && typeof value === "object") {
        return Object.values(value).map(CollectSearchText).filter(Boolean).join(" ");
    }

    return "";
}

/**
 * Match each query word against the chosen fields of each record.
 * With no fields specified, all enumerable record properties are searched.
 *
 * Pass only plain data (not DOM elements) to this helper.
 */
export function SearchRecords(records, query, options = {}) {
    const words = NormalizeSearchText(query).split(" ").filter(Boolean);
    const entries = Array.isArray(records) ? records : [];
    if (!words.length) return [...entries];

    const fields = Array.isArray(options.fields) ? options.fields : null;
    const limit = Number.isFinite(options.limit) && options.limit >= 0
        ? options.limit
        : Infinity;

    const matches = [];
    for (const record of entries) {
        const searchable = fields
            ? fields.map(key => record?.[key])
            : record;

        const text = NormalizeSearchText(CollectSearchText(searchable));
        if (words.every(word => text.includes(word))) {
            matches.push(record);
            if (matches.length >= limit) break;
        }
    }
    return matches;
}

/**
 * Create an accessible, reusable search input.
 * The returned controller lets the host get/set its value or focus it.
 */
export function CreateSearchBar({
    container,
    label = "Search",
    placeholder = "Search",
    initialValue = "",
    onSearch = () => {}
} = {}) {
    if (!(container instanceof HTMLElement)) {
        throw new TypeError("CreateSearchBar requires a container element.");
    }

    const labelElement = document.createElement("label");
    labelElement.className = "tm-search-bar";

    const caption = document.createElement("span");
    caption.className = "tm-search-label";
    caption.textContent = label;

    const input = document.createElement("input");
    input.className = "tm-search-input";
    input.type = "search";
    input.placeholder = placeholder;
    input.autocomplete = "off";
    input.value = String(initialValue ?? "");

    labelElement.append(caption, input);
    container.replaceChildren(labelElement);

    input.addEventListener("input", () => onSearch(input.value));
    input.addEventListener("search", () => onSearch(input.value));

    return {
        Element: input,
        GetValue: () => input.value,
        SetValue(value, notify = false) {
            input.value = String(value ?? "");
            if (notify) onSearch(input.value);
        },
        Focus: () => input.focus(),
        Clear: (notify = true) => {
            input.value = "";
            if (notify) onSearch("");
        }
    };
}
