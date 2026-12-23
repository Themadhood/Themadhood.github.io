import {loadHeaderFooter, HF_main, setText} from "/GlobalAssets/HeaderFooter/Classic/HeaderFooter.js";

const HOME_CONFIG_URL = new URL("./Home.json", import.meta.url);

async function LoadHome(){
  const response = await fetch(HOME_CONFIG_URL, {cache: "no-store"});
  if(!response.ok) throw new Error(`Failed to load ${HOME_CONFIG_URL} (${response.status})`);
  return await response.json();
}

function AddText(parent,tag,text,className){
  const el=document.createElement(tag);
  if(className)el.className=className;
  el.textContent=text;
  parent.appendChild(el);
  return el;
}
function AddLink(parent,href,label,className){
  const a=document.createElement("a");
  if(className)a.className=className;
  a.href=href;
  a.textContent=label;
  if(/^https?:\/\//i.test(href)){a.target="_blank";a.rel="noopener noreferrer";}
  parent.appendChild(a);
  return a;
}
// Hero content and appearance are configured in Home.json. The shared
// settings are used only as optional fallbacks for brand-specific values.
function RenderHero(page,settings){
  const host = document.querySelector("[data-hero]");
  const hero = page.hero;
  if(!hero || hero.enabled === false){
    host.hidden = true;
    return;
  }

  const SetOptionalText = (selector, value) => {
    const element = host.querySelector(selector);
    const text = typeof value === "string" ? value.trim() : "";
    setText(element, text);
    element.hidden = !text;
  };

  SetOptionalText("[data-hero-eyebrow]", hero.eyebrow);
  setText(host.querySelector("[data-hero-headline]"), hero.headline ?? settings.brand?.title ?? "");
  SetOptionalText("[data-hero-headline-accent]", hero.headlineAccent);

  // The home hero's image is independent of the BizCard/brand background.
  // Resolve paths from the JSON file, accepting absolute site or HTTPS URLs.
  if(typeof hero.image === "string" && hero.image.trim()){
    const imageURL = new URL(hero.image.trim(), HOME_CONFIG_URL);
    if(["http:", "https:"].includes(imageURL.protocol)){
      host.style.setProperty("--home-hero-image", `url(${JSON.stringify(imageURL.href)})`);
    }
  }

  const heroProperties = {
    imagePosition: "--home-hero-position",
    mobileImagePosition: "--home-hero-mobile-position",
    overlay: "--home-hero-overlay",
    mobileOverlay: "--home-hero-mobile-overlay"
  };
  for(const [key, variable] of Object.entries(heroProperties)){
    if(typeof hero[key] === "string" && hero[key].trim()){
      host.style.setProperty(variable, hero[key]);
    }
  }
  const colorProperties = {
    background: "--home-hero-background",
    headline: "--home-hero-headline",
    headlineAccent: "--home-hero-accent",
    eyebrow: "--home-hero-eyebrow",
    body: "--home-hero-body",
    primaryButtonBackground: "--home-primary-bg",
    primaryButtonText: "--home-primary-text",
    primaryButtonBorder: "--home-primary-border",
    secondaryButtonBackground: "--home-secondary-bg",
    secondaryButtonText: "--home-secondary-text",
    secondaryButtonBorder: "--home-secondary-border"
  };
  for(const [key, variable] of Object.entries(colorProperties)){
    const color = hero.colors?.[key];
    if(typeof color === "string" && CSS.supports("color", color)){
      host.style.setProperty(variable, color);
    }
  }

  const body = host.querySelector("[data-hero-body]");
  body.replaceChildren();
  for(const paragraph of (Array.isArray(hero.body) ? hero.body : [])){
    if(typeof paragraph === "string" && paragraph.trim()){
      AddText(body, "p", paragraph);
    }
  }
  body.hidden = !body.childElementCount;

  const actions = host.querySelector("[data-hero-actions]");
  actions.replaceChildren();
  for(const button of (Array.isArray(hero.buttons) ? hero.buttons : [])){
    if(typeof button?.label !== "string" || !button.label.trim() ||
       typeof button.href !== "string" || !button.href.trim()) continue;
    const url = new URL(button.href, window.location.href);
    if(!["http:", "https:", "mailto:", "tel:"].includes(url.protocol)) continue;
    const style = button.type === "primary" ? "primary" : "secondary";
    AddLink(actions, button.href, button.label, "music-hero-button " + style);
  }
  actions.hidden = !actions.childElementCount;
  host.hidden = false;
}
// -----------------------------------------------------------------------------
// Dynamic sections — keep JSON compatibility with Classic presentation.
// Sections appear in JSON order; hero, contact, and services are handled elsewhere.
// -----------------------------------------------------------------------------

/** Turn a JSON section key into an anchor-friendly ID. */
function SectionID(key, index) {
  return String(key)
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "") || "section-" + String(index + 1);
}

/** Keep only nonempty paragraph strings. */
function SectionParagraphs(value) {
  return (Array.isArray(value) ? value : []).filter(
    paragraph => typeof paragraph === "string" && paragraph.trim()
  );
}

/** Check whether a card has something that can be displayed. */
function HasSectionContent(value) {
  return typeof value === "string" ? Boolean(value.trim()) : Boolean(value);
}

/**
 * Render arbitrary Index.json sections using the original Classic presentation.
 * Paragraphs flow vertically with spacing preserved from blank JSON entries.
 * Item sections remain regular cards, without Eclipse area/detail numbering.
 */
function RenderSectionContent(section, host) {
  const rawBody = Array.isArray(section.body) ? section.body : [];
  const paragraphs = rawBody.filter(value => typeof value === "string");
  const items = Array.isArray(section.items)
    ? section.items.filter(item => item && typeof item === "object" && !Array.isArray(item))
    : [];

  const renderedItems = items.filter(item =>
    ["title", "name", "body", "note", "icon"].some(key => HasSectionContent(item[key]))
  );
  if (!renderedItems.length && !paragraphs.some(value => value.trim())) return false;

  // Blank JSON strings separate paragraphs, as on the Classic hero.
  for (const paragraph of paragraphs) {
    if (!paragraph.trim()) {
      const spacer = document.createElement("div");
      spacer.className = "classic-paragraph-break";
      spacer.setAttribute("aria-hidden", "true");
      host.appendChild(spacer);
    } else {
      AddText(host, "p", paragraph, "classic-section-paragraph");
    }
  }

  if (renderedItems.length) {
    const grid = document.createElement("div");
    grid.className = "grid cols-3 classic-item-grid";

    for (const item of renderedItems) {
      const card = document.createElement("article");
      card.className = "card branch-item classic-item";
      const content = document.createElement("div");

      if (HasSectionContent(item.icon)) {
        const icon = document.createElement("img");
        icon.src = String(item.icon);
        icon.alt = String(item.title || item.name || "");
        card.appendChild(icon);
      }
      if (item.title || item.name) {
        const heading = document.createElement("h3");
        const title = String(item.title || item.name);
        if (item.href) AddLink(heading, String(item.href), title);
        else heading.textContent = title;
        content.appendChild(heading);
      }
      if (HasSectionContent(item.body)) AddText(content, "p", String(item.body));
      if (HasSectionContent(item.note)) {
        AddText(content, "p", String(item.note), "classic-item-note");
      }

      card.appendChild(content);
      grid.appendChild(card);
    }
    host.appendChild(grid);
  }

  return true;
}

/** Generate all enabled sections in their original Index.json order. */
function RenderMiddleSections(page, settings) {
  const target = document.querySelector("[data-dynamic-sections]");
  target.replaceChildren();

  const reserved = new Set(["hero", "contact", "services"]);
  const usedIDs = new Set(["contact", "work"]);
  let visibleIndex = 0;

  for (const [key, section] of Object.entries(page)) {
    if (
      reserved.has(key.toLowerCase()) ||
      !section ||
      typeof section !== "object" ||
      Array.isArray(section) ||
      section.enabled === false ||
      (!Array.isArray(section.body) && !Array.isArray(section.items))
    ) {
      continue;
    }

    const content = document.createElement("div");
    content.className = "classic-section-content";
    if (!RenderSectionContent(section, content)) continue;

    const wrapper = document.createElement("div");
    wrapper.className = "classic-dynamic-section";

    let sectionId = SectionID(key, visibleIndex);
    if (usedIDs.has(sectionId)) sectionId += "-" + String(visibleIndex + 1);
    usedIDs.add(sectionId);
    wrapper.id = sectionId;
    wrapper.setAttribute("aria-label", String(section.title || key));

    const card = document.createElement("section");
    card.className = "card classic-section-card";
    AddText(card, "h2", String(section.title || key));

    if (HasSectionContent(section.description)) {
      AddText(card, "p", String(section.description), "section-description");
    }

    card.appendChild(content);
    wrapper.appendChild(card);
    target.appendChild(wrapper);
    visibleIndex++;
  }
}
function RenderContact(page,settings){
  const host=document.querySelector("#contact");
  host.replaceChildren();
  const email=String(settings.brand?.email||"").trim();
  for(const [key,config] of [["contact",page.contact],["services",page.services]]){
    if(config?.enabled!==true)continue;
    const section=document.createElement("div");
    const paragraphs=Array.isArray(config.body)?config.body.filter(p=>typeof p==="string"&&p.trim()):[];
    const links=(Array.isArray(config.links)?config.links:[]).filter(l=>typeof l?.href==="string"&&l.href.trim()&&l.label);
    const showEmail=key==="contact"&&config.showEmail===true&&email;
    if(!paragraphs.length&&!links.length&&!showEmail)continue;
    if(config.title)AddText(section,"h2",String(config.title));
    for(const p of paragraphs)AddText(section,"p",p);
    const actions=document.createElement("div");
    actions.className="contact-actions";
    if(showEmail)AddLink(actions,"mailto:"+email,email);
    for(const link of links)AddLink(actions,link.href.trim(),link.label,"contact-button");
    if(actions.childElementCount)section.appendChild(actions);
    host.appendChild(section);
  }
  host.hidden=!host.childElementCount;
}
async function Main(){
  // This index belongs to Music, even when opened without a branch query.
  const url = new URL(window.location.href);
  if(url.searchParams.get("branch") !== "music"){
    url.searchParams.set("branch", "music");
    window.history.replaceState(window.history.state, "", url);
  }

  await loadHeaderFooter();
  const {settings}=await HF_main();
  const data=await LoadHome();
  RenderHero(data,settings);
  RenderMiddleSections(data,settings);
  RenderContact(data,settings);
  if(location.hash&&/^#[a-zA-Z][\w-]*$/.test(location.hash)){
    document.querySelector(location.hash)?.scrollIntoView({behavior:"smooth",block:"start"});
  }
}
Main().catch(error=>window.SiteErrors.Handle(error));

