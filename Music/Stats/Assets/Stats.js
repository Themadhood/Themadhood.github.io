/**
 * Music Stats / Eclipse
 * Music/Stats/Assets/Stats.json owns the page settings and available years.
 * Stats/<year>/Stats.json owns that year's content and relative assets.
 */
import { loadHeaderFooter, HF_main } from "/GlobalAssets/HeaderFooter/Classic/HeaderFooter.js";
import { loadPath } from "/GlobalAssets/JS/OpenJsons.js";

const Text = value => typeof value === "string" ? value.trim() : "";
const Display = value => typeof value === "number" && Number.isFinite(value) ? String(value) : Text(value);
const ArrayOf = value => Array.isArray(value) ? value : [];
const Select = name => document.querySelector("[data-stats-" + name + "]");

function Element(tag, className = "", text = "") {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
}

function SafeURL(value, base, allowFragment = true) {
    const raw = Text(value);
    if (!raw) return null;
    if (raw.startsWith("#")) return allowFragment ? raw : null;
    try {
        const url = new URL(raw, base);
        if (!["http:", "https:"].includes(url.protocol)) return null;
        return url.href;
    } catch {
        return null;
    }
}

function Link(label, href, base, className = "") {
    const url = SafeURL(href, base);
    if (!Text(label) || !url) return null;
    const node = Element("a", className, label);
    node.href = url;
    if (!url.startsWith("#") && new URL(url).origin !== location.origin) {
        node.target = "_blank";
        node.rel = "noopener noreferrer";
    }
    return node;
}

// Inline links, bold and italic. User text is never interpreted as HTML.
function RenderInline(parent, text, base) {
    const value = Display(text);
    const pattern = /\[([^\]\r\n]+)\]\(([^)\r\n]+)\)|\*\*([^*\r\n]+)\*\*|\*([^*\r\n]+)\*/g;
    let offset = 0;
    for (const match of value.matchAll(pattern)) {
        parent.append(document.createTextNode(value.slice(offset, match.index)));
        if (match[1] !== undefined) {
            parent.append(Link(match[1], match[2], base) || document.createTextNode(match[1]));
        } else {
            parent.append(Element(match[3] !== undefined ? "strong" : "em", "", match[3] ?? match[4]));
        }
        offset = match.index + match[0].length;
    }
    parent.append(document.createTextNode(value.slice(offset)));
}

function Paragraph(text, base) {
    const paragraph = Element("p");
    RenderInline(paragraph, text, base);
    return paragraph;
}

function RenderParagraphs(host, paragraphs, base) {
    for (const line of ArrayOf(paragraphs)) {
        if (Text(line)) host.append(Paragraph(line, base));
    }
}

function RenderActions(host, buttons, base) {
    for (const item of ArrayOf(buttons)) {
        const link = Link(item?.label, item?.href, base, item?.type === "link" ? "stats-text-link" : "stats-button");
        if (link) host.append(link);
    }
    host.hidden = !host.childElementCount;
}

function Labels(data) {
    const labels = data.labels || {};
    return {
        year: Text(labels.year) || "Year",
        viewImage: Text(labels.viewImage) || "View image",
        close: Text(labels.close) || "Close",
        original: Text(labels.original) || "Open original",
        actualSize: Text(labels.actualSize) || "Actual size",
        fitImage: Text(labels.fitImage) || "Fit image",
        empty: Text(labels.empty) || "No statistics are available yet."
    };
}

function CreateViewer(labels) {
    const dialog = Select("lightbox");
    const image = Select("lightbox-image");
    const viewport = Select("lightbox-viewport");
    const zoom = Select("zoom");
    const original = Select("original");
    const caption = Select("lightbox-caption");
    const close = Select("close");
    let trigger = null;

    function SetZoom(active) {
        viewport.classList.toggle("stats-actual-size", active);
        zoom.setAttribute("aria-pressed", String(active));
        zoom.textContent = active ? labels.fitImage : labels.actualSize;
        viewport.scrollTop = 0;
        viewport.scrollLeft = 0;
    }

    close.textContent = labels.close;
    original.textContent = labels.original;
    SetZoom(false);
    close.addEventListener("click", () => dialog.close());
    zoom.addEventListener("click", () => SetZoom(zoom.getAttribute("aria-pressed") !== "true"));
    dialog.addEventListener("click", event => {
        if (event.target === dialog) dialog.close();
    });
    dialog.addEventListener("close", () => {
        image.removeAttribute("src");
        if (trigger?.isConnected) trigger.focus();
        trigger = null;
    });

    return (data, url, base, button) => {
        trigger = button;
        Select("lightbox-title").textContent = Text(data.title) || Text(data.alt) || labels.viewImage;
        caption.replaceChildren();
        if (Text(data.caption)) RenderInline(caption, data.caption, base);
        caption.hidden = !Text(data.caption);
        image.alt = Text(data.alt);
        image.src = url;
        original.href = url;
        SetZoom(false);
        dialog.showModal();
        close.focus();
    };
}

function RenderImage(data, base, openImage, labels, mode = "section") {
    if (!data || data.enabled === false) return null;
    const url = SafeURL(data.src, base, false);
    if (!url) return null;
    const title = Text(data.title) || Text(data.alt) || labels.viewImage;
    if (data.display === "link") {
        const host = Element("div", "stats-image-link");
        const button = Element("button", "stats-button", Text(data.label) || title);
        button.type = "button";
        button.addEventListener("click", () => openImage(data, url, base, button));
        host.append(button);
        return host;
    }

    const align = ["left", "right", "center", "full"].includes(data.align) ? data.align : "center";
    const figure = Element("figure", "stats-figure stats-figure-" + (mode === "hero" ? "hero" : mode === "gallery" ? "center" : align));
    if (typeof data.width === "number" && Number.isFinite(data.width)) {
        figure.style.setProperty("--stats-image-width", Math.max(20, Math.min(100, data.width)) + "%");
    }
    const button = Element("button", "stats-figure-open");
    button.type = "button";
    button.setAttribute("aria-label", Text(data.label) || labels.viewImage + ": " + title);
    const image = Element("img");
    image.alt = Text(data.alt);
    image.src = url;
    image.decoding = "async";
    if (mode !== "hero") image.loading = "lazy";
    button.addEventListener("click", () => openImage(data, url, base, button));
    button.append(image);
    figure.append(button);
    if (Text(data.caption)) {
        const caption = Element("figcaption");
        RenderInline(caption, data.caption, base);
        figure.append(caption);
    }
    image.addEventListener("error", () => {
        // Keep the original-file action available if the preview cannot render.
        button.className = "stats-button";
        button.textContent = Text(data.label) || title;
        button.setAttribute("aria-label", Text(data.label) || title);
    });
    return figure;
}

function RenderKPIs(block, base) {
    const grid = Element("div", "stats-kpis");
    for (const item of ArrayOf(block.items)) {
        if (!item || item.enabled === false || !Text(item.label) || !Display(item.value)) continue;
        const card = Element("article", "stats-kpi");
        card.append(Element("span", "stats-kpi-label", item.label));
        card.append(Element("strong", "stats-kpi-value", Display(item.value)));
        if (Text(item.note)) {
            const note = Element("span", "stats-kpi-note");
            RenderInline(note, item.note, base);
            card.append(note);
        }
        grid.append(card);
    }
    return grid.childElementCount ? grid : null;
}

function RenderBreakdown(block) {
    const chart = Element("div", "stats-breakdown");
    for (const item of ArrayOf(block.items)) {
        if (!item || item.enabled === false || !Text(item.label)) continue;
        const percent = item.percentage;
        if (typeof percent !== "number" || !Number.isFinite(percent) || percent < 0 || percent > 100) continue;
        const row = Element("div", "stats-bar-row");
        const top = Element("div", "stats-bar-top");
        top.append(Element("span", "stats-bar-name", item.label));
        const value = [Display(item.value), String(percent) + "%"].filter(Boolean).join(" · ");
        top.append(Element("span", "stats-bar-value", value));
        const track = Element("div", "stats-bar-track");
        track.setAttribute("aria-hidden", "true");
        const fill = Element("div", "stats-bar-fill");
        fill.style.width = percent + "%";
        if (Text(item.color) && CSS.supports("color", item.color)) {
            fill.style.setProperty("--stats-bar-item-color", item.color);
        }
        track.append(fill);
        row.append(top, track);
        chart.append(row);
    }
    return chart.childElementCount ? chart : null;
}

function RenderTable(block, base) {
    const columns = ArrayOf(block.columns);
    if (!columns.length) return null;
    const wrap = Element("div", "stats-table-wrap");
    wrap.tabIndex = 0;
    const table = Element("table", "stats-table");
    if (Text(block.caption)) {
        const caption = Element("caption");
        RenderInline(caption, block.caption, base);
        table.append(caption);
        wrap.setAttribute("aria-label", block.caption);
    }
    const head = Element("thead");
    const headings = Element("tr");
    for (const column of columns) {
        const th = Element("th");
        th.scope = "col";
        RenderInline(th, Display(column), base);
        headings.append(th);
    }
    head.append(headings);
    const body = Element("tbody");
    for (const row of ArrayOf(block.rows)) {
        if (!Array.isArray(row)) continue;
        const tr = Element("tr");
        for (let i = 0; i < columns.length; i++) {
            const td = Element("td");
            RenderInline(td, Display(row[i]), base);
            tr.append(td);
        }
        body.append(tr);
    }
    if (!body.childElementCount) return null;
    table.append(head, body);
    wrap.append(table);
    return wrap;
}

function RenderBlock(block, base, openImage, labels) {
    if (!block || block.enabled === false) return null;
    switch (block.type) {
        case "paragraph":
            return Text(block.text) ? Paragraph(block.text, base) : null;
        case "heading": {
            if (!Text(block.text)) return null;
            const heading = Element(block.level === 4 ? "h4" : "h3");
            RenderInline(heading, block.text, base);
            return heading;
        }
        case "image":
            return RenderImage(block, base, openImage, labels);
        case "gallery": {
            const grid = Element("div", "stats-gallery");
            for (const image of ArrayOf(block.items)) {
                const item = RenderImage(image, base, openImage, labels, "gallery");
                if (item) grid.append(item);
            }
            return grid.childElementCount ? grid : null;
        }
        case "stats":
            return RenderKPIs(block, base);
        case "breakdown":
            return RenderBreakdown(block);
        case "table":
            return RenderTable(block, base);
        case "list": {
            const list = Element(block.ordered ? "ol" : "ul", "stats-list");
            for (const text of ArrayOf(block.items)) {
                if (!Text(text)) continue;
                const li = Element("li");
                RenderInline(li, text, base);
                list.append(li);
            }
            return list.childElementCount ? list : null;
        }
        case "buttons": {
            const actions = Element("div", "stats-actions");
            RenderActions(actions, block.items, base);
            return actions.childElementCount ? actions : null;
        }
        default:
            return null;
    }
}

function RenderHero(data, base, openImage, labels) {
    const hero = data.hero || {};
    Select("eyebrow").textContent = Text(hero.eyebrow);
    Select("eyebrow").hidden = !Text(hero.eyebrow);
    Select("title").textContent = Text(hero.headline) || Text(data.title);
    RenderParagraphs(Select("intro"), hero.body, base);
    RenderActions(Select("hero-actions"), hero.buttons, base);
    const figure = RenderImage(hero.image, base, openImage, labels, "hero");
    if (figure) {
        Select("hero-image").append(figure);
        Select("hero-image").hidden = false;
        Select("hero").classList.add("stats-hero-with-image");
    }
}

function RenderYear(data, year, base, openImage, labels) {
    Select("year-heading").textContent = Text(data.title) || year;
    const period = Select("period");
    period.textContent = Text(data.period);
    period.hidden = !period.textContent;
    const intro = Select("year-body");
    RenderParagraphs(intro, data.intro, base);
    Select("year-intro").hidden = period.hidden && !intro.childElementCount;

    const host = Select("sections");
    const used = new Set();
    let visible = 0;
    for (const sectionData of ArrayOf(data.sections)) {
        if (!sectionData || sectionData.enabled === false) continue;
        const content = Element("div", "stats-prose");
        for (const block of ArrayOf(sectionData.blocks)) {
            const node = RenderBlock(block, base, openImage, labels);
            if (node) content.append(node);
        }
        if (!content.childElementCount) continue;
        const theme = ["gradient", "plain"].includes(sectionData.theme) ? sectionData.theme : visible % 2 === 0 ? "gradient" : "plain";
        const section = Element("section", "stats-section stats-" + theme);
        const id = Text(sectionData.id);
        if (/^[a-zA-Z][\w-]*$/.test(id) && !used.has(id)) {
            section.id = id;
            used.add(id);
        }
        const shell = Element("div", "stats-shell");
        if (Text(sectionData.title)) {
            const heading = Element("h2", "stats-section-title");
            RenderInline(heading, sectionData.title, base);
            shell.append(heading);
        }
        shell.append(content);
        section.append(shell);
        host.append(section);
        visible++;
    }
    Select("empty").textContent = labels.empty;
    Select("empty").hidden = visible > 0 || !Select("year-intro").hidden;
}

function AvailableYears(data) {
    return [...new Set(ArrayOf(data.years).map(Display).filter(year => /^\d{4}$/.test(year)))]
        .sort((a, b) => Number(b) - Number(a));
}

function ChooseYear(data, years, requested) {
    if (years.includes(requested)) return requested;
    const preferred = Display(data.defaultYear);
    return years.includes(preferred) ? preferred : years[0];
}

function RenderYearNavigation(years, year, labels) {
    const select = Select("year-select");
    Select("year-label").textContent = labels.year;
    Select("year-nav").setAttribute("aria-label", labels.year);
    for (const value of years) {
        const option = Element("option", "", value);
        option.value = value;
        select.append(option);
    }
    select.value = year;
    select.addEventListener("change", () => {
        if (!years.includes(select.value) || select.value === year) return;
        const url = new URL(location.href);
        url.searchParams.set("year", select.value);
        url.hash = "";
        location.assign(url.href);
    });
}

function ApplyTheme(settings, data) {
    const branch = settings.brand?.colors || {};
    const page = data.colors || {};
    const color = (key, fallback) => Text(page[key]) || Text(branch[key]) || fallback;
    const bg = color("bg", "#000000");
    const text = Text(page.text) || Text(branch.linkColor) || "#f5f5f5";
    const muted = color("muted", "#b8b8c2");
    const link = color("linkColor", "#f5f5f5");
    const card = color("card", "#17171c");
    const accent = color("accent", "#74131c");
    const directions = { "LB-RT": "45deg", "LT-RB": "135deg", "LR": "90deg", "TB": "180deg" };
    const variables = {
        "--stats-bg": bg,
        "--stats-hero-bg": color("heroBg", bg),
        "--stats-text": text,
        "--stats-muted": muted,
        "--stats-eyebrow": color("eyebrowColor", muted),
        "--stats-link": link,
        "--stats-focus": color("focusColor", link),
        "--stats-border": color("border", "#2a2a34"),
        "--stats-card": card,
        "--stats-value": color("statValueColor", text),
        "--stats-label": color("statLabelColor", muted),
        "--stats-note": color("statNoteColor", muted),
        "--stats-button-bg": color("buttonBg", card),
        "--stats-button-text": color("buttonText", text),
        "--stats-year-bar-bg": color("yearBarBg", bg),
        "--stats-year-heading": color("yearHeadingColor", text),
        "--stats-year-bg": color("yearBg", card),
        "--stats-year-text": color("yearText", text),
        "--stats-year-label": color("yearLabelColor", muted),
        "--stats-gradient-start": color("sectionGradientStart", card),
        "--stats-gradient-end": color("sectionGradientEnd", bg),
        "--stats-gradient-angle": directions[color("sectionGradientDirection", "LB-RT").toUpperCase()] || "45deg",
        "--stats-bar-track": color("barTrack", card),
        "--stats-bar-fill": color("barFill", accent),
        "--stats-bar-label": color("barLabelColor", text),
        "--stats-bar-value": color("barValueColor", muted),
        "--stats-table-header-bg": color("tableHeaderBg", card),
        "--stats-table-header-text": color("tableHeaderText", text),
        "--stats-table-row-bg": color("tableRowBg", bg),
        "--stats-table-text": color("tableText", muted),
        "--stats-caption": color("imageCaptionColor", muted),
        "--stats-lightbox-bg": color("lightboxBg", card),
        "--stats-lightbox-text": color("lightboxText", text),
        "--stats-lightbox-backdrop": color("lightboxBackdrop", "rgba(0,0,0,.8)"),
        "--stats-lightbox-image-bg": color("lightboxImageBg", bg)
    };
    for (const [name, value] of Object.entries(variables)) {
        document.documentElement.style.setProperty(name, value);
    }
}

async function Main() {
    // This page belongs exclusively to Music, like Albums, Story and Production.
    const url = new URL(window.location.href);
    if (url.searchParams.get("branch") !== "music") {
        url.searchParams.set("branch", "music");
        window.history.replaceState(window.history.state, "", url.href);
    }
    await loadHeaderFooter();
    const { settings } = await HF_main();
    const folder = "/Music/Stats/";
    const assetsFolder = folder + "Assets/";
    const data = await loadPath(assetsFolder, "Stats");
    const base = new URL(assetsFolder, location.origin);
    const labels = Labels(data);
    if (!Text(data.hero?.headline) && !Text(data.title)) throw new Error("Stats.json requires hero.headline or title");
    ApplyTheme(settings, data);
    const openImage = CreateViewer(labels);
    RenderHero(data, base, openImage, labels);
    const years = AvailableYears(data);
    const year = ChooseYear(data, years, url.searchParams.get("year"));
    document.title = Text(data.title) || Text(data.hero.headline);
    if (Text(data.description)) document.querySelector('meta[name="description"]').content = data.description;
    if (!year) {
        Select("year-nav").hidden = true;
        Select("empty").textContent = labels.empty;
        Select("empty").hidden = false;
        Select("page").hidden = false;
        return;
    }

    const yearFolder = folder + year + "/";
    const yearData = await loadPath(yearFolder, "Stats");
    if (yearData.year !== undefined && Display(yearData.year) !== year) throw new Error("Stats.json year does not match its folder");
    RenderYearNavigation(years, year, labels);
    RenderYear(yearData, year, new URL(yearFolder, location.origin), openImage, labels);
    document.title = (Text(yearData.title) || year) + " | " + document.title;
    if (url.searchParams.get("year") !== year) {
        url.searchParams.set("year", year);
        history.replaceState(null, "", url.href);
    }
    Select("page").hidden = false;
    if (location.hash && /^#[a-zA-Z][\w-]*$/.test(location.hash)) {
        document.getElementById(location.hash.slice(1))?.scrollIntoView({ block: "start" });
    }
}

Main().catch(error => window.SiteErrors.Handle(error));
