/**
 * AI-Usage / Eclipse
 * Each branch owns its AI-Usage/AI-Usage.json. Shared settings and layout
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

// Relative assets and links resolve from the branch's AI-Usage directory,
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
    const figure = Element("figure", hero ? "ai-usage-image ai-usage-image-hero" : "ai-usage-image ai-usage-image-" + align);
    const width = Number(image.width);
    if (Number.isFinite(width) && width > 0) {
        figure.style.setProperty("--ai-usage-image-width", Math.max(20, Math.min(100, width)) + "%");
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
        const style = button?.type === "link" ? "ai-usage-text-link" : "ai-usage-button";
        const link = Link(button?.label, button?.href, base, style);
        if (link) host.append(link);
    }
    host.hidden = !host.childElementCount;
}

function RenderHero(hero, base) {
    const eyebrow = document.querySelector("[data-ai-usage-eyebrow]");
    eyebrow.textContent = Text(hero.eyebrow);
    eyebrow.hidden = !eyebrow.textContent;
    document.querySelector("[data-ai-usage-title]").textContent = Text(hero.headline);
    const intro = document.querySelector("[data-ai-usage-intro]");
    for (const line of ArrayOf(hero.body)) {
        if (Text(line)) intro.append(Paragraph(line, base));
    }
    RenderActions(document.querySelector("[data-ai-usage-actions]"), hero.buttons, base);

    const host = document.querySelector("[data-ai-usage-hero-image]");
    const figure = ImageFigure(hero.image, base, true);
    if (figure) {
        host.append(figure);
        host.hidden = false;
        document.querySelector("[data-ai-usage-hero]").classList.add("ai-usage-hero-with-image");
        figure.querySelector("img").addEventListener("error", () => {
            host.hidden = true;
            document.querySelector("[data-ai-usage-hero]").classList.remove("ai-usage-hero-with-image");
        });
    }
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
            const list = Element(block.ordered ? "ol" : "ul", "ai-usage-list");
            for (const item of ArrayOf(block.items)) {
                if (!Text(item)) continue;
                const li = Element("li");
                RenderInline(li, item, base);
                list.append(li);
            }
            return list.childElementCount ? list : null;
        }
        case "buttons": {
            const actions = Element("div", "ai-usage-actions");
            RenderActions(actions, block.items, base);
            return actions.childElementCount ? actions : null;
        }
        default:
            return null;
    }
}

function RenderSections(sections, base) {
    const host = document.querySelector("[data-ai-usage-sections]");
    const usedIDs = new Set();
    const anchors = [];
    let visible = 0;
    for (const data of ArrayOf(sections)) {
        if (!data || data.enabled === false) continue;
        const content = Element("div", "ai-usage-content");
        for (const block of ArrayOf(data.blocks)) {
            const node = RenderBlock(block, base);
            if (node) content.append(node);
        }
        if (!content.childElementCount) continue;

        const section = Element("section", "ai-usage-section " + (visible % 2 === 0 ? "ai-usage-gradient" : "ai-usage-plain"));
        const id = Text(data.id);
        if (/^[a-zA-Z][\w-]*$/.test(id) && !usedIDs.has(id)) {
            section.id = id;
            usedIDs.add(id);
            if (Text(data.title)) anchors.push({ id, title: data.title });
        }
        const shell = Element("div", "ai-usage-shell ai-usage-editorial");
        if (Text(data.title)) {
            const title = Element("h2", "ai-usage-section-title");
            RenderInline(title, data.title, base);
            shell.append(title);
        }
        shell.append(content);
        section.append(shell);
        host.append(section);
        visible++;
    }
    return anchors;
}

function RenderContents(contents, anchors, base) {
    const host = document.querySelector("[data-ai-usage-contents]");
    if (!contents || contents.enabled === false || !anchors.length) return;
    const title = Text(contents.title) || "On this page";
    host.setAttribute("aria-label", title);
    document.querySelector("[data-ai-usage-contents-title]").textContent = title;
    const list = document.querySelector("[data-ai-usage-contents-links]");
    for (const anchor of anchors) {
        const item = Element("li");
        const link = Link(anchor.title, "#" + anchor.id, base);
        if (link) {
            item.append(link);
            list.append(item);
        }
    }
    host.hidden = !list.childElementCount;
}

function ApplyTheme(settings, data) {
    const branch = settings.brand?.colors || {};
    const page = data.colors || {};
    const colors = { ...branch, ...page };
    const root = document.documentElement;
    const angles = { "LB-RT": "45deg", "LT-RB": "135deg", "LR": "90deg", "TB": "180deg" };
    const variables = {
        "--ai-usage-bg": colors.bg || "#000",
        "--ai-usage-hero-bg": page.heroBg || colors.bg || "#000",
        "--ai-usage-ink": page.text || branch.linkColor || "#f5f5f5",
        "--ai-usage-copy": colors.muted || "#b8b8c2",
        "--ai-usage-eyebrow": colors.eyebrowColor || colors.muted || "#b8b8c2",
        "--ai-usage-link": colors.linkColor || "#f5f5f5",
        "--ai-usage-line": colors.border || "#2a2a34",
        "--ai-usage-contents-bg": page.contentsBg || colors.bg || "#000",
        "--ai-usage-contents-text": page.contentsText || page.text || branch.linkColor || "#f5f5f5",
        "--ai-usage-button-bg": colors.buttonBg || "#171720",
        "--ai-usage-button-text": colors.buttonText || "#fff",
        "--ai-usage-gradient-start": colors.sectionGradientStart || colors.card || "#171720",
        "--ai-usage-gradient-end": colors.sectionGradientEnd || colors.bg || "#000",
        "--ai-usage-gradient-angle": angles[Text(colors.sectionGradientDirection).toUpperCase()] || "45deg"
    };
    for (const [name, value] of Object.entries(variables)) {
        root.style.setProperty(name, value);
    }
}

async function Main() {
    await loadHeaderFooter();
    const { branch, settings } = await HF_main();
    const folder = "/" + await resolveBranchFolder(branch) + "/AI-Usage/";
    const data = await loadPath(folder, "AI-Usage");
    const base = new URL(folder, location.origin);
    if (!Text(data?.hero?.headline)) throw new Error("AI-Usage.json requires hero.headline");
    ApplyTheme(settings, data);

    document.title = Text(data.title) || data.hero.headline;
    if (Text(data.description)) {
        document.querySelector('meta[name="description"]').content = data.description;
    }
    RenderHero(data.hero, base);
    const anchors = RenderSections(data.sections, base);
    RenderContents(data.contents, anchors, base);
    document.querySelector("[data-ai-usage-page]").hidden = false;

    if (location.hash && /^#[a-zA-Z][\w-]*$/.test(location.hash)) {
        document.getElementById(location.hash.slice(1))?.scrollIntoView({ block: "start" });
    }
}

Main().catch(error => window.SiteErrors.Handle(error));
