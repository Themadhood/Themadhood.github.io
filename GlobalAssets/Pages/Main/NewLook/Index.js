/**
 * Themadhood — NewLook home page
 *
 * Data sources:
 *   /<branch>/Assets/JSONs/Index.json     Page text, section cards, and links
 *   /<branch>/Assets/JSONs/Settings.json  Branding, colors, background, and email
 *
 * Page order:
 *   Hero > any number of middle sections > Contact > shared Footer
 *
 * Middle sections come from the top-level objects in Index.json, in JSON order.
 * Each section needs a "body" array or an "items" array to be displayed.
 * Set "enabled": false to hide a section.
 *
 * This file belongs to NewLook only; Classic has its own renderer.
 */
import {
    loadHeaderFooter,
    HF_main,
    setText
} from "/GlobalAssets/HeaderFooter/Classic/HeaderFooter.js";

import { loadBranch } from "/GlobalAssets/JS/OpenJsons.js";


// -----------------------------------------------------------------------------
// Small helpers for safely creating page elements
// -----------------------------------------------------------------------------

/** Return only non-empty text entries from an optional JSON array. */
function Nonempty(items) {
    return (Array.isArray(items) ? items : []).filter(
        value => typeof value === "string" && value.trim()
    );
}

/** Create a text-only HTML element. JSON text is never interpreted as HTML. */
function AddText(parent, tag, value, className) {
    const node = document.createElement(tag);

    if (className) {
        node.className = className;
    }

    node.textContent = value;
    parent.appendChild(node);
    return node;
}

/** Create a link and open external HTTP links in a separate tab. */
function AddLink(parent, href, label, className) {
    const link = document.createElement("a");

    link.className = className;
    link.href = href;
    link.textContent = label;

    if (/^https?:\/\//i.test(href)) {
        link.target = "_blank";
        link.rel = "noopener noreferrer";
    }

    parent.appendChild(link);
    return link;
}


// -----------------------------------------------------------------------------
// Theme — settings.brand.colors from the current branch's Settings.json
// -----------------------------------------------------------------------------

function ApplyNewLookTheme(settings) {
    const colors = settings.brand?.colors || {};
    const root = document.documentElement;

    // These are mapped explicitly so the branch's chosen button colors win.
    root.style.setProperty("--nl-button-bg", colors.buttonBg || "#0f0f12");
    root.style.setProperty("--nl-button-text", colors.buttonText || "#f5f5f5");
    root.style.setProperty("--nl-link-color", colors.linkColor || "#f5f5f5");

    // Middle-section gradient. Missing values fall back to card and bg.
    root.style.setProperty(
        "--nl-gradient-start",
        colors.sectionGradientStart || colors.card || "#171720"
    );
    root.style.setProperty(
        "--nl-gradient-end",
        colors.sectionGradientEnd || colors.bg || "#000000"
    );

    // The direction describes the first color's starting side/corner.
    // LB-RT = left-bottom to right-top, LT-RB = left-top to right-bottom.
    const directions = {
        "LB-RT": "45deg",
        "LT-RB": "135deg",
        "LR": "90deg",
        "TB": "180deg"
    };

    const direction = String(
        colors.sectionGradientDirection || "LB-RT"
    ).trim().toUpperCase();

    root.style.setProperty(
        "--nl-gradient-angle",
        directions[direction] || directions["LB-RT"]
    );
}


// -----------------------------------------------------------------------------
// Hero — page.hero in Index.json
// -----------------------------------------------------------------------------

function RenderHero(page, settings) {
    setText(
        document.querySelector("[data-hero-headline]"),
        page.hero?.headline || settings.brand?.title || "Themadhood"
    );

    setText(
        document.querySelector("[data-brand-context]"),
        settings.brand?.brandContext || "Themadhood Network"
    );

    // hero.image is independent of brand.background, which BizCard also uses.
    // Older branches without hero.image still use their brand.background.
    const image = document.querySelector("[data-hero-image]");
    const imagePath = String(
        page.hero?.image ?? settings.brand?.background ?? ""
    ).trim();

    if (image) {
        image.hidden = !imagePath;

        if (imagePath) {
            image.src = imagePath;
        } else {
            image.removeAttribute("src");
        }
    }

    // hero.body: an array of paragraph strings.
    const body = document.querySelector("[data-hero-body]");
    body.replaceChildren();

    Nonempty(page.hero?.body).forEach(paragraph => {
        AddText(body, "p", paragraph);
    });

    // hero.buttons: [{ label, href, type: "button" | "link" }, ...]
    // An empty array means no buttons; no key means legacy default buttons.
    const actions = document.querySelector("[data-hero-actions]");
    actions.replaceChildren();

    const configuredButtons = page.hero?.buttons;
    const legacyProjectLink = (settings.nav?.items || []).find(
        item => item?.href && /projects|work|showcase/i.test(item.label || "")
    );

    const buttons = Array.isArray(configuredButtons)
        ? configuredButtons
        : [
            ...(legacyProjectLink
                ? [{
                    label: "Explore our work ↗",
                    href: legacyProjectLink.href,
                    type: "button"
                }]
                : []),
            {
                label: "About this branch →",
                href: "#about",
                type: "link"
            }
        ];

    for (const button of buttons) {
        if (
            typeof button?.href !== "string" ||
            !button.href.trim() ||
            typeof button.label !== "string" ||
            !button.label.trim()
        ) {
            continue;
        }

        const type = String(button.type || "button").toLowerCase();
        const style = (type === "link" || type === "text")
            ? "nl-text-link"
            : "nl-button";

        AddLink(actions, button.href.trim(), button.label.trim(), style);
    }
}


// -----------------------------------------------------------------------------
// Middle sections — every eligible top-level Index.json object
// -----------------------------------------------------------------------------

/** Turn the JSON key into a stable HTML id, e.g. "selected_work". */
function SectionID(key, index) {
    const slug = String(key)
        .toLowerCase()
        .replace(/[^a-z0-9_-]+/g, "-")
        .replace(/^-+|-+$/g, "");

    return slug || "section-" + String(index + 1);
}

/** Check whether text or another supported value should be rendered. */
function HasContent(value) {
    return typeof value === "string" ? Boolean(value.trim()) : Boolean(value);
}

/**
 * Render one middle section's right-hand content.
 *
 * "body" = paragraph cards ("DETAIL / 01" etc.).
 * "items" = linked/unlinked area cards ("AREA / 01" etc.).
 *
 * Set "detailPrefix" or "areaPrefix" on each section to customize labels.
 * Individual items may also specify "areaPrefix"; existing "label" overrides
 * the full label (including its number) for backwards compatibility.
 * When both exist, body paragraphs appear above the cards.
 */
function RenderSectionContents(section, host) {
    const paragraphs = Nonempty(section.body);
    const items = Array.isArray(section.items)
        ? section.items.filter(entry => entry && typeof entry === "object")
        : [];

    if (items.length) {
        host.className = "nl-item-grid";

        for (const [index, entry] of items.entries()) {
            if (
                !HasContent(entry.title) &&
                !HasContent(entry.name) &&
                !HasContent(entry.body) &&
                !HasContent(entry.note) &&
                !HasContent(entry.icon)
            ) {
                continue;
            }

            const card = document.createElement("article");
            card.className = "nl-item";

            AddText(
                card,
                "div",
                String(entry.label || (entry.areaPrefix ?? section.areaPrefix ?? "AREA") + " / " + String(index + 1).padStart(2, "0")),
                "nl-item-kicker"
            );

            if (entry.icon) {
                const icon = document.createElement("img");
                icon.className = "nl-item-icon";
                icon.src = entry.icon;
                icon.alt = entry.title || entry.name || "";
                card.appendChild(icon);
            }

            if (entry.title || entry.name) {
                const heading = document.createElement("h3");
                const name = String(entry.title || entry.name);

                if (entry.href) {
                    AddLink(heading, entry.href, name);
                } else {
                    heading.textContent = name;
                }

                card.appendChild(heading);
            }

            if (HasContent(entry.body)) {
                AddText(card, "p", String(entry.body));
            }

            if (HasContent(entry.note)) {
                AddText(card, "p", String(entry.note), "nl-item-note");
            }

            host.appendChild(card);
        }
    } else {
        host.className = "nl-editorial-details";

        for (const [index, paragraph] of paragraphs.entries()) {
            const detail = document.createElement("article");
            detail.className = "nl-detail";

            AddText(
                detail,
                "div",
                String(section.detailPrefix ?? "DETAIL") + " / " + String(index + 1).padStart(2, "0"),
                "nl-detail-kicker"
            );

            AddText(detail, "p", paragraph);
            host.appendChild(detail);
        }
    }

    // A section with both items and body also receives an introductory block.
    if (items.length && paragraphs.length) {
        const intro = document.createElement("div");
        intro.className = "nl-section-body";

        paragraphs.forEach(paragraph => AddText(intro, "p", paragraph));
        host.prepend(intro);
    }

    return host.childElementCount > 0;
}

/**
 * Generate sections in the exact top-level order of Index.json.
 * Skip special sections, disabled sections, and empty sections.
 *
 * 1st visible section = gradient; 2nd = plain; then repeat.
 */
function RenderMiddleSections(page, settings) {
    const container = document.querySelector("[data-dynamic-sections]");
    container.replaceChildren();

    const reserved = new Set(["hero", "contact", "services"]);
    const usedIDs = new Set(["contact", "work"]);
    let visibleIndex = 0;

    for (const [key, section] of Object.entries(page)) {
        if (
            reserved.has(key.toLowerCase()) ||
            !section ||
            typeof section !== "object" ||
            Array.isArray(section) ||
            section.enabled === false
        ) {
            continue;
        }

        if (!Array.isArray(section.body) && !Array.isArray(section.items)) {
            continue;
        }

        const content = document.createElement("div");
        if (!RenderSectionContents(section, content)) {
            continue;
        }

        const wrapper = document.createElement("section");
        wrapper.className = "nl-section " + (
            visibleIndex % 2 === 0 ? "nl-section-tinted" : "nl-section-black"
        );

        let sectionId = SectionID(key, visibleIndex);
        if (usedIDs.has(sectionId)) {
            sectionId += "-" + String(visibleIndex + 1);
        }

        usedIDs.add(sectionId);
        wrapper.id = sectionId;
        wrapper.setAttribute("aria-label", String(section.title || key));

        const shell = document.createElement("div");
        shell.className = "nl-shell nl-editorial-layout";

        const intro = document.createElement("div");
        intro.className = "nl-section-intro";

        AddText(
            intro,
            "p",
            String(section.eyebrow || key + " / " + (settings.branchId || "THEMADHOOD")),
            "nl-eyebrow"
        );
        AddText(intro, "h2", String(section.title || key));

        if (HasContent(section.description)) {
            AddText(intro, "p", String(section.description), "nl-intro-note");
        }

        shell.append(intro, content);
        wrapper.appendChild(shell);
        container.appendChild(wrapper);
        visibleIndex++;
    }
}


// -----------------------------------------------------------------------------
// Contact — unified contact, with legacy contact + services compatibility
// -----------------------------------------------------------------------------

/**
 * Show the branch's email address and mailto button.
 * Email comes from settings.brand.email; the button label can be overridden.
 */
function AddEmailActions(actions, email, contact) {
    const group = document.createElement("div");
    group.className = "nl-email-actions";

    const address = AddLink(
        group,
        "mailto:" + email,
        email,
        "nl-email-address"
    );
    address.title = "Email " + email;

    AddLink(
        group,
        "mailto:" + email,
        contact?.emailLabel || "Open email app ↗",
        "nl-button"
    );

    actions.appendChild(group);
}

function RenderContact(page, settings) {
    const section = document.querySelector("#contact");

    // The newer format keeps everything under contact.
    // Older branches may supply both contact and services.
    const contact = page.contact?.enabled === true ? page.contact : null;
    const services = page.services?.enabled === true ? page.services : null;

    if (!contact && !services) {
        section.hidden = true;
        return;
    }

    const unified = Boolean(contact && !services);
    const primary = unified ? contact : (services || contact);
    const email = String(settings.brand?.email || "").trim();

    const actions = document.querySelector("[data-contact-actions]");
    actions.replaceChildren();

    // Legacy pages can have links in both objects.
    const links = [
        ...(Array.isArray(primary?.links) ? primary.links : []),
        ...(!unified && primary !== contact && Array.isArray(contact?.links)
            ? contact.links
            : [])
    ];

    for (const item of links) {
        if (
            typeof item?.href !== "string" ||
            !item.href.trim() ||
            typeof item.label !== "string" ||
            !item.label.trim()
        ) {
            continue;
        }

        const type = String(item.type || "button").toLowerCase();
        const style = (type === "link" || type === "text")
            ? "nl-text-link"
            : "nl-button";
        const label = item.label.trim() + (item.arrow === false ? "" : " ↗");

        AddLink(actions, item.href.trim(), label, style);
    }

    if (contact?.showEmail === true && email) {
        AddEmailActions(actions, email, contact);
    }

    const copy = unified
        ? Nonempty(contact.body)
        : Nonempty([...(contact?.body || []), ...(services?.body || [])]);

    if (!copy.length && !actions.childElementCount) {
        section.hidden = true;
        return;
    }

    setText(
        document.querySelector("[data-contact-eyebrow]"),
        primary?.eyebrow || (services ? "PROJECT INQUIRIES" : "CONTACT")
    );
    setText(
        document.querySelector("[data-contact-title]"),
        primary?.headline || primary?.title || "Get in touch."
    );
    setText(
        document.querySelector("[data-contact-description]"),
        copy.join(" ")
    );

    section.hidden = false;
}


// -----------------------------------------------------------------------------
// Startup — load shared layout, branch settings, then page data
// -----------------------------------------------------------------------------

async function Main() {
    await loadHeaderFooter();

    const { branch, settings } = await HF_main();
    const page = await loadBranch(branch, "Index") || {};

    ApplyNewLookTheme(settings);
    RenderHero(page, settings);
    RenderMiddleSections(page, settings);
    RenderContact(page, settings);

    // Only scroll to a simple, valid ID after dynamic sections exist.
    const hash = location.hash;
    if (hash && /^#[a-zA-Z][\w-]*$/.test(hash)) {
        document.querySelector(hash)?.scrollIntoView({ block: "start" });
    }
}

// Let the existing shared error handler show page errors.
Main().catch(error => window.SiteErrors.Handle(error));
