import {loadHeaderFooter, HF_main} from "/GlobalAssets/HeaderFooter/Classic/HeaderFooter.js";
import {loadBranch} from "/GlobalAssets/JS/OpenJsons.js";

const PAGE_URL = new URL("./Links.json", import.meta.url);
const MUSIC_BRANCH = "music";

const Text = value => typeof value === "string" ? value.trim() : "";
const List = value => Array.isArray(value) ? value : [];
const Name = value => Text(value).toLowerCase();
const Find = (root, selector) => root.querySelector(selector);

function Add(parent, tag, text, className){
    const element = document.createElement(tag);
    if(className) element.className = className;
    if(text != null) element.textContent = text;
    parent.appendChild(element);
    return element;
}

function SetText(element, value){
    element.textContent = Text(value);
    element.hidden = !Text(value);
}

function Paragraphs(host, value){
    host.replaceChildren();
    for(const line of Array.isArray(value) ? value : [value]){
        if(Text(line)) Add(host, "p", line);
    }
    host.hidden = !host.childElementCount;
}

function ValidHref(value){
    const href = Text(value);
    if(!href) return "";
    try{
        const url = new URL(href, window.location.href);
        return ["http:", "https:", "mailto:", "tel:"].includes(url.protocol) ? href : "";
    }catch{
        return "";
    }
}

function IsCurrentBranchLink(value){
    try{
        const url = new URL(value, window.location.href);
        return url.origin === window.location.origin
            && url.pathname.endsWith(".html")
            && url.searchParams.get("branch") === MUSIC_BRANCH;
    }catch{
        return false;
    }
}

function SetHref(element, href){
    element.href = href;
    const url = new URL(href, window.location.href);
    if(["http:", "https:"].includes(url.protocol) && url.origin !== window.location.origin){
        element.target = "_blank";
        element.rel = "noopener noreferrer";
    }
}

// Keep the Classic Links data contract: own sections plus selected, direct
// external branch sections. Do not recurse into external references.
async function MergeSections(data){
    const sections = [];
    function Merge(section, sourceBranch){
        if(!Text(section?.title)) return;
        let target = sections.find(item => item.title === section.title);
        if(!target){
            target = {title:section.title, links:[]};
            sections.push(target);
        }
        for(const link of List(section.links)){
            if(!Text(link?.label) || link.enabled === false || IsCurrentBranchLink(link.href)) continue;
            // Classic also skips old self-redirect links originating in imported branches.
            try{
                const url = new URL(link.href, window.location.href);
                if(url.origin === window.location.origin && url.pathname.endsWith(".html")
                    && url.searchParams.get("branch") === sourceBranch) continue;
            }catch{}
            if(!target.links.some(item => Text(item.label) === Text(link.label) && Text(item.href) === Text(link.href))){
                target.links.push({...link});
            }
        }
    }
    for(const section of List(data.sections)) Merge(section, MUSIC_BRANCH);
    const imports = await Promise.all(List(data.external).map(async source => {
        if(!Text(source?.branch) || !List(source.sections).length) return null;
        try{
            return {source, data:await loadBranch(source.branch, "Links")};
        }catch(error){
            console.warn("Could not load external links:", source.branch, error);
            return null;
        }
    }));
    for(const item of imports){
        if(!item) continue;
        for(const title of List(item.source.sections)){
            const section = List(item.data.sections).find(section => section?.title === title);
            if(section) Merge(section, item.source.branch);
        }
    }
    return sections.filter(section => section.links.length);
}

function FindLink(sections, reference){
    if(!reference) return null;
    return List(sections.find(section => section.title === reference.section)?.links)
        .find(link => Name(link.label) === Name(reference.label) && ValidHref(link.href)) || null;
}

function ApplyTheme(host, theme){
    const colors = {
        background:"--links-bg", headline:"--links-ink", muted:"--links-muted",
        highlight:"--links-highlight", border:"--links-line", panel:"--links-panel",
        featuredPanel:"--links-featured-panel", panelAccent:"--links-panel-accent",
        featuredAccent:"--links-featured-accent", primaryButtonBackground:"--links-primary-bg",
        primaryButtonText:"--links-primary-text", primaryButtonBorder:"--links-primary-border",
        secondaryButtonBackground:"--links-secondary-bg", secondaryButtonText:"--links-secondary-text",
        secondaryButtonBorder:"--links-secondary-border"
    };
    const gradients = {heroGradient:"--links-hero-gradient", supportGradient:"--links-support-gradient"};
    const sizes = {headlineSize:"--links-title-size", bodySize:"--links-body-size"};
    for(const [mapping, property] of [[colors,"color"], [gradients,"background"], [sizes,"font-size"]]){
        for(const [key, variable] of Object.entries(mapping)){
            const value = Text(theme?.[key]);
            if(value && CSS.supports(property, value)) host.style.setProperty(variable, value);
        }
    }
}

function Button(host, config, sections){
    const href = ValidHref(config?.href || FindLink(sections, config?.link)?.href);
    if(!href || !Text(config?.label) || config.enabled === false) return false;
    const element = Add(host, "a", config.label, "links-button" + (config.type === "primary" ? " primary" : ""));
    SetHref(element, href);
    return true;
}

function Arrow(host){
    const arrow = Add(host, "span", "↗", "links-arrow");
    arrow.setAttribute("aria-hidden", "true");
}

function RenderRow(host, link){
    const href = ValidHref(link.href);
    const element = Add(host, href ? "a" : "div", null, "links-row" + (href ? "" : " links-row-no-url"));
    if(href){
        SetHref(element, href);
        Add(element, "strong", link.label);
        Arrow(element);
    }else{
        Add(element, "span", link.label);
    }
}

function RenderHero(root, page, sections, listening){
    const host = Find(root, "[data-links-hero]");
    const hero = page.hero;
    if(!hero || hero.enabled === false) return new Set();
    SetText(Find(host, "[data-hero-headline]"), hero.headline);
    SetText(Find(host, "[data-hero-accent]"), hero.headlineAccent);
    Paragraphs(Find(host, "[data-hero-body]"), hero.body);
    const actions = Find(host, "[data-hero-actions]");
    actions.replaceChildren();
    for(const button of List(hero.buttons)) Button(actions, button, sections);
    actions.hidden = !actions.childElementCount;

    const selected = new Set();
    const cards = Find(host, "[data-featured-platforms]");
    cards.replaceChildren();
    for(const name of List(page.listen?.featuredPlatforms)){
        const link = List(listening?.links).find(link => Name(link.label) === Name(name) && ValidHref(link.href));
        if(!link || selected.has(link)) continue;
        selected.add(link);
        const card = Add(cards, "a", null, "links-platform-card");
        SetHref(card, ValidHref(link.href));
        Arrow(card);
        Add(card, "strong", link.label);
    }
    cards.hidden = !cards.childElementCount;
    host.classList.toggle("links-hero-single", cards.hidden);
    host.hidden = false;
    return selected;
}

function RenderListen(root, config, section, selected, settings){
    const host = Find(root, "[data-listen]");
    if(!section) return;
    const grid = Find(host, "[data-listen-platforms]");
    const other = Find(host, "[data-other-platforms]");
    const notices = Find(host, "[data-listen-notices]");
    grid.replaceChildren();
    other.replaceChildren();
    notices.replaceChildren();

    for(const link of section.links){
        if(selected.has(link)) continue;
        if(ValidHref(link.href)){
            RenderRow(grid, link);
        }else if(Text(config.noticeContains) && Name(link.label).includes(Name(config.noticeContains))){
            Add(notices, "p", link.label);
        }else{
            const suffix = Text(config.noLinkSuffix);
            const label = suffix && link.label.endsWith(suffix) ? link.label.slice(0, -suffix.length).trim() : link.label;
            Add(other, "span", label);
        }
    }
    if(notices.childElementCount && Text(settings.brand?.email) && Text(config.emailLabel)){
        const href = ValidHref("mailto:" + settings.brand.email);
        if(href){
            const p = Add(notices, "p");
            const link = Add(p, "a", config.emailLabel, "links-text-link");
            SetHref(link, href);
        }
    }
    SetText(Find(host, "[data-listen-title]"), config.title || section.title);
    SetText(Find(host, "[data-other-heading]"), other.childElementCount ? config.otherHeading : "");
    grid.hidden = !grid.childElementCount;
    other.hidden = !other.childElementCount;
    notices.hidden = !notices.childElementCount;
    host.hidden = grid.hidden && other.hidden && notices.hidden;
}

function RenderSupport(root, config, sections){
    const host = Find(root, "[data-support]");
    if(!config || config.enabled === false) return null;
    const link = FindLink(sections, config.link);
    if(!link) return null;
    SetText(Find(host, "[data-support-label]"), config.label);
    SetText(Find(host, "[data-support-title]"), config.title);
    Paragraphs(Find(host, "[data-support-body]"), config.body);
    const actions = Find(host, "[data-support-actions]");
    actions.replaceChildren();
    if(!Button(actions, {label:config.buttonLabel, href:link.href, type:"primary"}, sections)) return null;
    host.hidden = false;
    return config.moveFromDirectory === false ? null : link;
}

function RenderDirectory(root, config, sections, listening, support){
    const host = Find(root, "[data-directory]");
    host.replaceChildren();
    const primary = [];
    const rest = [];
    for(const section of sections){
        if(section === listening) continue;
        const links = section.links.filter(link => link !== support);
        if(!links.length) continue;
        (section.title === config.primarySection ? primary : rest).push({section, links});
    }
    for(const group of [primary, rest]){
        if(!group.length) continue;
        const column = Add(host, "div", null, "links-utility-column");
        for(const {section,links} of group){
            const subsection = Add(column, "section", null, "links-group");
            Add(subsection, "h2", config.sectionTitles?.[section.title] || section.title);
            const directory = Add(subsection, "div", null, "links-directory");
            for(const link of links) RenderRow(directory, link);
        }
    }
    host.hidden = !host.childElementCount;
}

async function LoadPage(){
    const response = await fetch(PAGE_URL, {cache:"no-store"});
    if(!response.ok) throw new Error("Failed to load " + PAGE_URL + " (" + response.status + ")");
    return response.json();
}

async function Main(){
    // The shared Classic shell uses the URL's branch parameter.
    const url = new URL(window.location.href);
    if(url.searchParams.get("branch") !== MUSIC_BRANCH){
        url.searchParams.set("branch", MUSIC_BRANCH);
        window.history.replaceState(window.history.state, "", url);
    }
    await loadHeaderFooter();
    const {settings} = await HF_main();
    const [page, data] = await Promise.all([LoadPage(), loadBranch(MUSIC_BRANCH, "Links")]);
    const sections = await MergeSections(data);
    const root = document.querySelector("[data-music-links]");
    if(Text(page.title)) document.title = page.title;
    ApplyTheme(root, page.theme);

    const listenConfig = page.listen || {};
    const listening = sections.find(section => section.title === listenConfig.section);
    const selected = RenderHero(root, page, sections, listening);
    RenderListen(root, listenConfig, listening, selected, settings);
    const support = RenderSupport(root, page.support, sections);
    RenderDirectory(root, page.directory || {}, sections, listening, support);

    if(window.location.hash){
        const target = window.location.hash.slice(1);
        document.getElementById(target)?.scrollIntoView({block:"start"});
    }
}

Main().catch(error => window.SiteErrors.Handle(error));
