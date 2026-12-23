import { loadHeaderFooter, HF_main, setText } from "/GlobalAssets/HeaderFooter/Classic/HeaderFooter.js";
import { loadJson, buildAlbumIndex, normalizeAlbumId, normalizeSongId, songPathId } from "/Music/Albums/Assets/js/helpers.js";

const PRODUCTION_URL = new URL("./Production.json", import.meta.url);
const ALBUM_CONFIG_URL = new URL("../../Albums/Assets/json/Config.json", import.meta.url);

function HasText(value){
  return typeof value === "string" && Boolean(value.trim());
}

function AddText(parent, tag, text, className){
  const element = document.createElement(tag);
  if(className) element.className = className;
  element.textContent = text;
  parent.appendChild(element);
  return element;
}

function SetOptionalText(element, value){
  const text = HasText(value) ? value : "";
  setText(element, text);
  element.hidden = !text;
}

function AddParagraphs(host, value){
  const lines = Array.isArray(value) ? value : [value];
  for(const line of lines){
    if(HasText(line)) AddText(host, "p", line);
  }
}

function ValidHref(value){
  if(!HasText(value)) return "";
  try{
    const url = new URL(value, window.location.href);
    return ["http:", "https:", "mailto:", "tel:"].includes(url.protocol) ? value : "";
  }catch{
    return "";
  }
}

function ConfigureLink(element, link){
  const href = ValidHref(link?.href);
  if(!href || !HasText(link?.label)){
    element.hidden = true;
    return false;
  }
  element.href = href;
  setText(element, link.label);
  element.hidden = false;
  return true;
}

function ApplyTheme(page){
  const host = document.querySelector("[data-production]");
  const colors = {
    background:"--production-bg", headline:"--production-headline",
    muted:"--production-muted", accent:"--production-accent", eyebrow:"--production-eyebrow",
    border:"--production-border", card:"--production-card", cardBorder:"--production-card-border",
    cardAccent:"--production-card-accent", primaryButtonBackground:"--production-primary-bg",
    primaryButtonText:"--production-primary-text", primaryButtonBorder:"--production-primary-border",
    secondaryButtonBackground:"--production-secondary-bg", secondaryButtonText:"--production-secondary-text",
    secondaryButtonBorder:"--production-secondary-border"
  };
  const gradients = {
    heroGradient:"--production-hero-gradient",
    consoleGradient:"--production-console-gradient",
    waveGradient:"--production-wave-gradient"
  };
  for(const [key, variable] of Object.entries(colors)){
    const value = page.theme?.[key];
    if(HasText(value) && CSS.supports("color", value)) host.style.setProperty(variable, value);
  }
  for(const [key, variable] of Object.entries(gradients)){
    const value = page.theme?.[key];
    if(HasText(value) && CSS.supports("background", value)) host.style.setProperty(variable, value);
  }
}

function RenderHero(page){
  const host = document.querySelector("[data-production-hero]");
  const hero = page.hero;
  if(!hero || hero.enabled === false) return false;

  SetOptionalText(host.querySelector("[data-hero-eyebrow]"), hero.eyebrow);
  setText(host.querySelector("[data-hero-headline]"), hero.headline || "");
  setText(host.querySelector("[data-hero-headline-second]"), hero.headlineSecond || "");
  setText(host.querySelector("[data-hero-headline-accent]"), hero.headlineAccent || "");
  host.querySelector("[data-hero-second]").hidden = !HasText(hero.headlineSecond) && !HasText(hero.headlineAccent);

  const body = host.querySelector("[data-hero-body]");
  body.replaceChildren();
  AddParagraphs(body, hero.body);
  body.hidden = !body.childElementCount;

  const actions = host.querySelector("[data-hero-actions]");
  actions.replaceChildren();
  for(const button of Array.isArray(hero.buttons) ? hero.buttons : []){
    const link = document.createElement("a");
    if(ConfigureLink(link, button)){
      link.className = "production-button " + (button.type === "primary" ? "primary" : "secondary");
      actions.appendChild(link);
    }
  }
  actions.hidden = !actions.childElementCount;
  host.hidden = false;
  return true;
}

// Use the same catalog and route conventions as the Music homepage and Albums page.
async function LoadFeaturedSong(selection){
  const albumId = normalizeAlbumId(selection.album);
  const requested = normalizeSongId(selection.song).replace(/\.json$/i, "");
  if(!albumId || !requested) return null;
  const config = await loadJson(ALBUM_CONFIG_URL);
  const menu = await loadJson(new URL(config.menuJson, ALBUM_CONFIG_URL));
  const albumIndex = buildAlbumIndex(menu);
  if(!albumIndex.has(albumId)) throw new Error("Unknown album: " + albumId);

  const base = new URL(String(config.albumsRoot).replace(/\/+$/, "") + "/", ALBUM_CONFIG_URL);
  const root = new URL(albumId.split("/").map(encodeURIComponent).join("/") + "/", base);
  const album = await loadJson(new URL("Album.json", root));
  const paths = Array.isArray(album.songs) ? album.songs : [];
  const slug = value => value.replace(/_/g, "-");
  const path = paths.find(value => songPathId(value) === requested)
    || paths.find(value => slug(songPathId(value)) === slug(requested));
  if(!path) throw new Error("Song not listed in Album.json: " + requested);

  const song = await loadJson(new URL(path, root));
  const query = new URLSearchParams({album:albumId, song:normalizeSongId(song.id || songPathId(path))});
  const cover = song.cover || album.cover;
  return {
    title:selection.title ?? song.title ?? requested,
    subtitle:selection.subtitle ?? album.title ?? albumIndex.get(albumId).name,
    image:HasText(selection.image) ? new URL(selection.image, PRODUCTION_URL).href
      : HasText(cover) ? new URL(cover, root).href : "",
    href:"/Music/Albums/?" + query.toString()
  };
}

async function RenderFeaturedSong(page, settings){
  const host = document.querySelector("[data-featured-song]");
  const layout = document.querySelector("[data-hero-layout]");
  const config = page.featuredSong;
  layout.classList.add("production-hero-single");
  if(!config || config.enabled === false) return;

  try{
    const song = await LoadFeaturedSong(config);
    if(!song) return;
    SetOptionalText(host.querySelector("[data-featured-label]"), config.label);
    setText(host.querySelector("[data-featured-title]"), song.title);
    SetOptionalText(host.querySelector("[data-featured-subtitle]"), song.subtitle);

    const image = host.querySelector("[data-featured-art]");
    const top = host.querySelector("[data-console-top]");
    const sources = [...new Set([song.image, settings.brand?.logo].filter(HasText))];
    if(sources.length){
      let index = 0;
      image.addEventListener("error", () => {
        index++;
        if(index < sources.length) image.src = sources[index];
        else{
          image.hidden = true;
          top.classList.add("production-console-no-art");
        }
      });
      image.src = sources[index];
      image.hidden = false;
    }else top.classList.add("production-console-no-art");

    // The bars are decorative artwork, not measured audio or playback.
    const wave = host.querySelector("[data-featured-waveform]");
    wave.replaceChildren();
    if(config.waveform?.enabled !== false && Array.isArray(config.waveform?.heights)){
      for(const height of config.waveform.heights){
        if(typeof height !== "number" || !Number.isFinite(height)) continue;
        const bar = document.createElement("span");
        bar.style.setProperty("--wave-height", Math.max(0, Math.min(100, height)) + "%");
        wave.appendChild(bar);
      }
    }
    wave.hidden = !wave.childElementCount;

    const caption = host.querySelector("[data-featured-caption]");
    SetOptionalText(caption, config.caption);
    const hasLink = ConfigureLink(host.querySelector("[data-featured-link]"), {
      label: config.linkLabel, href:song.href
    });
    host.querySelector("[data-featured-footer]").hidden = caption.hidden && !hasLink;
    host.hidden = false;
    layout.classList.remove("production-hero-single");
  }catch(error){
    console.warn("Production featured song could not be loaded:", error);
  }
}

function RenderOverview(page){
  const host = document.querySelector("[data-production-overview]");
  const overview = page.overview;
  if(!overview || overview.enabled === false) return;
  SetOptionalText(host.querySelector("[data-overview-title]"), overview.title);
  ConfigureLink(host.querySelector("[data-overview-link]"), overview.link);

  const grid = host.querySelector("[data-overview-items]");
  grid.replaceChildren();
  for(const item of Array.isArray(overview.items) ? overview.items : []){
    if(!item || item.enabled === false) continue;
    const href = ValidHref(item.href);
    const card = document.createElement(href ? "a" : "article");
    card.className = "production-step";
    if(href) card.href = href;
    if(HasText(item.label)) AddText(card, "div", item.label, "production-eyebrow");
    if(HasText(item.title)) AddText(card, "h3", item.title);
    AddParagraphs(card, item.body);
    if(card.childElementCount) grid.appendChild(card);
  }
  host.hidden = !grid.childElementCount;
}

function Slug(value){
  return String(value ?? "").toLowerCase().trim().replace(/[^a-z0-9_-]+/g,"-").replace(/^-+|-+$/g,"");
}

function RenderDetails(page){
  const host = document.querySelector("[data-production-details]");
  host.replaceChildren();
  for(const section of Array.isArray(page.sections) ? page.sections : []){
    if(!section || section.enabled === false) continue;
    const sectionEl = document.createElement("section");
    sectionEl.className = "production-detail-section";
    sectionEl.id = Slug(section.id || section.title);
    if(HasText(section.title)) AddText(sectionEl, "h2", section.title);

    const intro = document.createElement("div");
    intro.className = "production-detail-intro";
    AddParagraphs(intro, section.body);
    if(intro.childElementCount) sectionEl.appendChild(intro);

    for(const item of Array.isArray(section.items) ? section.items : []){
      if(!item || item.enabled === false) continue;
      const row = document.createElement("article");
      row.className = "production-detail-row";
      row.id = Slug(item.id || item.title);
      const heading = document.createElement("div");
      if(HasText(item.title)) AddText(heading, "h3", item.title);
      if(item.details && typeof item.details === "object"){
        const meta = document.createElement("div");
        meta.className = "production-detail-meta";
        for(const [label,value] of Object.entries(item.details)){
          if(value !== null && value !== undefined && String(value).trim()) AddText(meta, "p", label + ": " + value);
        }
        if(meta.childElementCount) heading.appendChild(meta);
      }
      const copy = document.createElement("div");
      copy.className = "production-detail-copy";
      // Keep the existing Showcase data keys so content remains editable in JSON.
      for(const key of ["body", "Story", "Process"]){
        AddParagraphs(copy, item[key]);
      }
      if(!heading.childElementCount && !copy.childElementCount) continue;
      row.appendChild(heading);
      row.appendChild(copy);
      sectionEl.appendChild(row);
    }
    if(sectionEl.childElementCount) host.appendChild(sectionEl);
  }
}

async function Main(){
  const url = new URL(window.location.href);
  if(url.searchParams.get("branch") !== "music"){
    url.searchParams.set("branch", "music");
    window.history.replaceState(window.history.state, "", url);
  }

  await loadHeaderFooter();
  const {settings} = await HF_main();
  const page = await loadJson(PRODUCTION_URL);
  ApplyTheme(page);
  const hasHero = RenderHero(page);
  RenderOverview(page);
  RenderDetails(page);
  if(hasHero) await RenderFeaturedSong(page, settings);

  // Support both anchor links and the old Showcase item/path query convention.
  const params = new URL(window.location.href).searchParams;
  const rawTarget = window.location.hash.slice(1) || params.get("item") || params.get("path") || "";
  const target = rawTarget.includes("__") ? rawTarget.split("__").pop() : rawTarget.split("/").pop();
  if(target) document.getElementById(Slug(target))?.scrollIntoView({block:"start"});
}

Main().catch(error => window.SiteErrors.Handle(error));
