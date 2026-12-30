/**
 * Fund / Eclipse
 * Each branch owns its Fund/Fund.json. Shared settings and layout
 * still come from the existing HeaderFooter and OpenJsons modules.
 */
import { loadHeaderFooter, HF_main } from "/GlobalAssets/HeaderFooter/Classic/HeaderFooter.js";
import { loadPath, resolveBranchFolder } from "/GlobalAssets/JS/OpenJsons.js";

const Text = value => typeof value === "string" ? value.trim() : "";
const ArrayOf = value => Array.isArray(value) ? value : [];

function Element(tag, className = "", text = "") {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
}

// Relative assets and links resolve from the branch's Fund directory,
// not the shared template. Fragment links stay on the current page.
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

// A small inline formatting subset: [linked words](URL), **bold**, *italic*.
// All unformatted text is inserted as text nodes, never as raw HTML.
function RenderInline(parent, text, base) {
    const value = Text(text);
    const pattern = /\[([^\]\r\n]+)\]\(([^)\r\n]+)\)|\*\*([^*\r\n]+)\*\*|\*([^*\r\n]+)\*/g;
    let offset = 0;

    for (const match of value.matchAll(pattern)) {
        parent.append(document.createTextNode(value.slice(offset, match.index)));
        if (match[1] !== undefined) {
            const link = Link(match[1], match[2], base);
            parent.append(link || document.createTextNode(match[1]));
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

function ImageFigure(image, base, hero = false) {
    const src = SafeURL(image?.src, base, false);
    if (!src) return null;

    const align = ["left", "right", "center", "full"].includes(image.align) ? image.align : "center";
    const figure = Element("figure", hero ? "fund-image fund-image-hero" : "fund-image fund-image-" + align);
    const width = Number(image.width);
    if (Number.isFinite(width) && width > 0) {
        figure.style.setProperty("--fund-image-width", Math.max(20, Math.min(100, width)) + "%");
    }

    const picture = Element("img");
    picture.src = src;
    picture.alt = Text(image.alt);
    picture.decoding = "async";
    if (!hero) picture.loading = "lazy";
    picture.addEventListener("error", () => figure.remove());
    figure.append(picture);

    if (Text(image.caption)) {
        const caption = Element("figcaption");
        RenderInline(caption, image.caption, base);
        figure.append(caption);
    }

    return figure;
}

function RenderActions(host, buttons, base) {
    for (const button of ArrayOf(buttons)) {
        const style = button?.type === "link" ? "fund-text-link" : "fund-button";
        const link = Link(button?.label, button?.href, base, style);
        if (link) host.append(link);
    }
    host.hidden = !host.childElementCount;
}

function RenderHero(hero, base) {
    const eyebrow = document.querySelector("[data-fund-eyebrow]");
    eyebrow.textContent = Text(hero.eyebrow);
    eyebrow.hidden = !eyebrow.textContent;
    document.querySelector("[data-fund-title]").textContent = Text(hero.headline);
    const intro = document.querySelector("[data-fund-intro]");
    for (const line of ArrayOf(hero.body)) {
        if (Text(line)) intro.append(Paragraph(line, base));
    }
    RenderActions(document.querySelector("[data-fund-actions]"), hero.buttons, base);

    const host = document.querySelector("[data-fund-hero-image]");
    const figure = ImageFigure(hero.image, base, true);
    if (figure) {
        host.append(figure);
        host.hidden = false;
        document.querySelector("[data-fund-hero]").classList.add("fund-hero-with-image");
        figure.querySelector("img").addEventListener("error", () => {
            host.hidden = true;
            document.querySelector("[data-fund-hero]").classList.remove("fund-hero-with-image");
        });
    }
}

function RenderPlatforms(block, base) {
    const list = Element("div", "fund-platforms");
    for (const platform of ArrayOf(block.items)) {
        if (!Text(platform?.title)) continue;
        const card = Element("article", "fund-platform");
        const logo = SafeURL(platform.logo, base, false);
        if (logo) {
            const icon = Element("img", "fund-platform-logo");
            icon.src = logo;
            icon.alt = "";
            icon.loading = "lazy";
            icon.addEventListener("error", () => icon.remove());
            card.append(icon);
        }
        const copy = Element("div", "fund-platform-copy");
        copy.append(Element("h3", "", platform.title));
        for (const paragraph of ArrayOf(platform.body)) {
            if (Text(paragraph)) copy.append(Paragraph(paragraph, base));
        }
        card.append(copy);
        const action = Link(platform.buttonText, platform.href, base, "fund-button");
        if (action) card.append(action);
        list.append(card);
    }
    return list.childElementCount ? list : null;
}

// Goals are optional. A target can be displayed without a raised amount;
// no progress is invented when actual funding data has not been supplied.
function RenderGoals(block, base) {
    const grid = Element("div", "fund-goals");
    for (const goal of ArrayOf(block.items)) {
        if (!Text(goal?.title)) continue;
        const card = Element("article", "fund-goal");
        card.append(Element("h3", "", goal.title));
        if (Text(goal.description)) card.append(Paragraph(goal.description, base));

        const target = goal.target;
        const raised = goal.raised;
        if (typeof target === "number" && Number.isFinite(target) && target > 0) {
            let format;
            try {
                format = new Intl.NumberFormat(undefined, { style: "currency", currency: Text(goal.currency) || "USD", maximumFractionDigits: 2 });
            } catch {
                format = new Intl.NumberFormat();
            }
            const amount = Element("p", "fund-goal-amount", format.format(target) + (Text(goal.period) ? " / " + Text(goal.period) : ""));
            card.append(amount);
            if (typeof raised === "number" && Number.isFinite(raised) && raised >= 0) {
                const progress = Element("progress");
                progress.max = target;
                progress.value = Math.min(raised, target);
                progress.setAttribute("aria-label", goal.title);
                card.append(progress, Element("p", "fund-goal-progress", format.format(raised) + " / " + format.format(target)));
            }
        }
        const action = Link(goal.buttonText, goal.href, base, "fund-button");
        if (action) card.append(action);
        grid.append(card);
    }
    return grid.childElementCount ? grid : null;
}

function RenderBlock(block, base) {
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
            return ImageFigure(block, base);
        case "list": {
            const list = Element(block.ordered ? "ol" : "ul", "fund-list");
            for (const item of ArrayOf(block.items)) {
                if (!Text(item)) continue;
                const li = Element("li");
                RenderInline(li, item, base);
                list.append(li);
            }
            return list.childElementCount ? list : null;
        }
        case "buttons": {
            const actions = Element("div", "fund-actions");
            RenderActions(actions, block.items, base);
            return actions.childElementCount ? actions : null;
        }
        case "platforms":
            return RenderPlatforms(block, base);
        case "goals":
            return RenderGoals(block, base);
        default:
            return null;
    }
}

function RenderSections(sections, base) {
    const host = document.querySelector("[data-fund-sections]");
    const usedIDs = new Set();
    let visible = 0;
    for (const data of ArrayOf(sections)) {
        if (!data || data.enabled === false) continue;
        const content = Element("div", "fund-content");
        for (const block of ArrayOf(data.blocks)) {
            const node = RenderBlock(block, base);
            if (node) content.append(node);
        }
        if (!content.childElementCount) continue;

        const section = Element("section", "fund-section " + (visible % 2 === 0 ? "fund-gradient" : "fund-plain"));
        const id = Text(data.id);
        if (/^[a-zA-Z][\w-]*$/.test(id) && !usedIDs.has(id)) {
            section.id = id;
            usedIDs.add(id);
        }
        const shell = Element("div", "fund-shell fund-editorial");
        if (Text(data.title)) {
            const title = Element("h2", "fund-section-title");
            RenderInline(title, data.title, base);
            shell.append(title);
        }
        shell.append(content);
        section.append(shell);
        host.append(section);
        visible++;
    }
}

function ApplyTheme(settings, data) {
    const branch = settings.brand?.colors || {};
    const page = data.colors || {};
    const colors = { ...branch, ...page };
    const root = document.documentElement;
    const angles = { "LB-RT": "45deg", "LT-RB": "135deg", "LR": "90deg", "TB": "180deg" };
    const variables = {
        "--fund-bg": colors.bg || "#000",
        "--fund-hero-bg": page.heroBg || colors.bg || "#000",
        "--fund-ink": page.text || branch.linkColor || "#f5f5f5",
        "--fund-copy": colors.muted || "#b8b8c2",
        "--fund-eyebrow": colors.eyebrowColor || colors.muted || "#b8b8c2",
        "--fund-link": colors.linkColor || "#f5f5f5",
        "--fund-line": colors.border || "#2a2a34",
        "--fund-card": colors.card || "#171720",
        "--fund-accent": colors.accent || "#74131c",
        "--fund-button-bg": colors.buttonBg || "#171720",
        "--fund-button-text": colors.buttonText || "#fff",
        "--fund-gradient-start": colors.sectionGradientStart || colors.card || "#171720",
        "--fund-gradient-end": colors.sectionGradientEnd || colors.bg || "#000",
        "--fund-gradient-angle": angles[Text(colors.sectionGradientDirection).toUpperCase()] || "45deg"
    };
    for (const [name, value] of Object.entries(variables)) {
        root.style.setProperty(name, value);
    }
}

async function Main() {
    await loadHeaderFooter();
    const { branch, settings } = await HF_main();
    const folder = "/" + await resolveBranchFolder(branch) + "/Fund/";
    const data = await loadPath(folder, "Fund");
    const base = new URL(folder, location.origin);
    if (!Text(data?.hero?.headline)) throw new Error("Fund.json requires hero.headline");
    ApplyTheme(settings, data);

    document.title = Text(data.title) || data.hero.headline;
    if (Text(data.description)) {
        document.querySelector('meta[name="description"]').content = data.description;
    }
    RenderHero(data.hero, base);
    RenderSections(data.sections, base);
    document.querySelector("[data-fund-page]").hidden = false;

    if (location.hash && /^#[a-zA-Z][\w-]*$/.test(location.hash)) {
        document.getElementById(location.hash.slice(1))?.scrollIntoView({ block: "start" });
    }
}

Main().catch(error => window.SiteErrors.Handle(error));
