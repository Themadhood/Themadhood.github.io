import {loadHeaderFooter, HF_main, setText} from "/GlobalAssets/HeaderFooter/Classic/HeaderFooter.js";

import {
  loadJson, buildAlbumIndex, normalizeAlbumId, normalizeSongId, songPathId
} from "/Music/Albums/Assets/js/helpers.js";

const ALBUM_CONFIG_URL = new URL("../../Albums/Assets/json/Config.json", import.meta.url);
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
  // A number is treated as a percentage; CSS background-size strings
  // such as "cover", "120%", and "auto 120%" are also supported.
  const zoomProperties = {
    imageZoom: "--home-hero-zoom",
    mobileImageZoom: "--home-hero-mobile-zoom"
  };
  for(const [key, variable] of Object.entries(zoomProperties)){
    const value = hero[key];
    const size = typeof value === "number" && Number.isFinite(value) && value > 0
      ? value + "%"
      : typeof value === "string" ? value.trim() : "";
    if(size && !size.includes(",") && CSS.supports("background-size", size)){
      host.style.setProperty(variable, size);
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
// Collection — reuse the Albums page's data and routes; Home.json selects
// the entries, their order, and any desired display overrides.
// -----------------------------------------------------------------------------
function ApplyContentTheme(page){
  const host = document.querySelector("[data-home-content]");
  const properties = {
    background: "--home-content-bg",
    headline: "--home-content-headline",
    body: "--home-content-body",
    accent: "--home-content-accent",
    border: "--home-content-border",
    cardBackground: "--home-content-card",
    cardBorder: "--home-content-card-border",
    cardHover: "--home-content-card-hover"
  };
  for(const [key, variable] of Object.entries(properties)){
    const color = page.contentTheme?.[key];
    if(typeof color === "string" && CSS.supports("color", color)){
      host.style.setProperty(variable, color);
    }
  }
}

function AlbumDetailHref(albumId, songId){
  const query = new URLSearchParams({album: albumId});
  if(songId) query.set("song", songId);
  return "/Music/Albums/?" + query.toString();
}

function Nonempty(value){
  return typeof value === "string" && Boolean(value.trim());
}

function CreateCollectionRow(entry, kind, fallbackImage){
  const row = document.createElement("a");
  row.className = "music-" + kind + "-row";
  row.href = AlbumDetailHref(entry.albumId, entry.songId);
  const image = document.createElement("img");
  image.alt = "";
  image.loading = "lazy";
  image.decoding = "async";
  image.className = "music-collection-cover";
  const sources = [...new Set([entry.cover, fallbackImage].filter(Nonempty))];
  if(sources.length){
    let index = 0;
    image.addEventListener("error", () => {
      index += 1;
      if(index < sources.length) image.src = sources[index];
      else image.hidden = true;
    });
    image.src = sources[index];
    row.appendChild(image);
  }
  // Preserve the image column even if the image is unavailable.
  else{
    const placeholder = document.createElement("span");
    placeholder.className = "music-collection-cover";
    placeholder.setAttribute("aria-hidden", "true");
    row.appendChild(placeholder);
  }

  const copy = document.createElement("div");
  copy.className = "music-collection-copy";
  AddText(copy, "h3", entry.title);
  if(Nonempty(entry.subtitle)) AddText(copy, "p", entry.subtitle);
  row.appendChild(copy);

  const arrow = AddText(row, "span", "↗", "music-collection-arrow");
  arrow.setAttribute("aria-hidden", "true");
  return row;
}

async function RenderCollection(page, settings){
  const host = document.querySelector("[data-collection]");
  const config = page.collection;
  if(!config || config.enabled === false) return;

  const albumSelections = config.albums?.enabled === false || !Array.isArray(config.albums?.items)
    ? [] : config.albums.items;
  const songSelections = config.songs?.enabled === false || !Array.isArray(config.songs?.items)
    ? [] : config.songs.items;
  if(!albumSelections.length && !songSelections.length) return;

  try{
    const catalog = await loadJson(ALBUM_CONFIG_URL);
    const menu = await loadJson(new URL(catalog.menuJson, ALBUM_CONFIG_URL));
    const albumIndex = buildAlbumIndex(menu);
    const albumBase = new URL(String(catalog.albumsRoot).replace(/\/+$/, "") + "/", ALBUM_CONFIG_URL);
    const albumCache = new Map();

    function GetAlbum(albumId){
      if(!albumIndex.has(albumId)) throw new Error("Unknown album: " + albumId);
      if(!albumCache.has(albumId)){
        const root = new URL(albumId.split("/").map(encodeURIComponent).join("/") + "/", albumBase);
        albumCache.set(albumId, loadJson(new URL("Album.json", root)).then(album => ({album, root})));
      }
      return albumCache.get(albumId);
    }

    const localImage = (value, root) => Nonempty(value) ? new URL(value, root).href : "";
    const fallbackImage = settings.brand?.logo || "";
    const AlbumSubtitle = (album, albumId) => {
      const category = albumIndex.get(albumId)?.category;
      return category && category !== "Other" ? category : (album.details?.Type || "");
    };

    async function LoadAlbumSelection(selection){
      const entry = typeof selection === "string" ? {album:selection} : selection;
      const albumId = normalizeAlbumId(entry?.album);
      try{
        const {album, root} = await GetAlbum(albumId);
        return {
          albumId,
          title: entry.title ?? album.title ?? albumIndex.get(albumId).name,
          subtitle: entry.subtitle ?? AlbumSubtitle(album, albumId),
          cover: entry.image ? localImage(entry.image, HOME_CONFIG_URL) : localImage(album.cover, root)
        };
      }catch(error){
        console.warn("Homepage album selection could not be loaded:", albumId, error);
        return null;
      }
    }

    async function LoadSongSelection(entry){
      const albumId = normalizeAlbumId(entry?.album);
      const requested = normalizeSongId(entry?.song).replace(/\.json$/i,"");
      try{
        const {album, root} = await GetAlbum(albumId);
        const paths = Array.isArray(album.songs) ? album.songs : [];
        const slug = value => value.replace(/_/g, "-");
        const path = paths.find(path => songPathId(path) === requested)
          || paths.find(path => slug(songPathId(path)) === slug(requested));
        if(!path) throw new Error("Song not listed in Album.json: " + requested);
        const song = await loadJson(new URL(path, root));
        return {
          albumId,
          songId: normalizeSongId(song.id || songPathId(path)),
          title: entry.title ?? song.title ?? requested,
          subtitle: entry.subtitle ?? album.title ?? albumIndex.get(albumId).name,
          cover: entry.image ? localImage(entry.image, HOME_CONFIG_URL) : localImage(song.cover || album.cover, root)
        };
      }catch(error){
        console.warn("Homepage song selection could not be loaded:", albumId, requested, error);
        return null;
      }
    }

    const [albums, songs] = await Promise.all([
      Promise.all(albumSelections.map(LoadAlbumSelection)),
      Promise.all(songSelections.map(LoadSongSelection))
    ]);

    function RenderColumn(kind, selections, columnConfig){
      const column = host.querySelector("[data-" + kind + "-column]");
      const heading = column.querySelector("[data-" + kind + "-heading]");
      const list = column.querySelector("[data-" + kind + "-list]");
      list.replaceChildren();
      for(const entry of selections.filter(Boolean)){
        list.appendChild(CreateCollectionRow(entry, kind, fallbackImage));
      }
      const title = Nonempty(columnConfig?.title) ? columnConfig.title : "";
      setText(heading, title);
      heading.hidden = !title;
      column.hidden = !list.childElementCount;
      return !column.hidden;
    }
    const hasAlbums = RenderColumn("album", albums, config.albums);
    const hasSongs = RenderColumn("song", songs, config.songs);
    host.classList.toggle("music-collection-single", hasAlbums !== hasSongs);
    host.hidden = !hasAlbums && !hasSongs;
  }catch(error){
    // A missing catalog should not take down the rest of the homepage.
    console.warn("Homepage collection could not be loaded:", error);
  }
}

// -----------------------------------------------------------------------------
// Editorial sections — keep page-specific content in Home.json, not markup.
// The service and contact section types are intentionally not used by T.Music.
// -----------------------------------------------------------------------------
function SectionID(key, index){
  return String(key).toLowerCase().replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "") || "section-" + String(index + 1);
}

function RenderMiddleSections(page){
  const target = document.querySelector("[data-dynamic-sections]");
  target.replaceChildren();
  const reserved = new Set(["hero", "contentTheme", "collection", "contact", "services", "branches"]);
  let index = 0;
  for(const [key, section] of Object.entries(page)){
    if(reserved.has(key) || !section || typeof section !== "object"
      || Array.isArray(section) || section.enabled === false) continue;

    const paragraphs = Array.isArray(section.body) ? section.body.filter(Nonempty) : [];
    const links = Array.isArray(section.links) ? section.links.filter(link => Nonempty(link?.label) && Nonempty(link?.href)) : [];
    const items = Array.isArray(section.items) ? section.items.filter(item => item && (item.title || item.body)) : [];
    if(!paragraphs.length && !links.length && !items.length) continue;

    const wrapper = document.createElement("section");
    wrapper.className = "music-info-section music-home-shell";
    wrapper.id = SectionID(key, index++);
    const intro = document.createElement("div");
    intro.className = "music-info-intro";
    if(Nonempty(section.title)) AddText(intro, "h2", section.title);
    if(Nonempty(section.description)) AddText(intro, "p", section.description);
    const actions = document.createElement("div");
    actions.className = "music-info-actions";
    for(const link of links){
      AddLink(actions, link.href, link.label, "music-info-link");
    }
    if(actions.childElementCount) intro.appendChild(actions);
    wrapper.appendChild(intro);

    const content = document.createElement("div");
    content.className = "music-info-content";
    for(const paragraph of paragraphs) AddText(content, "p", paragraph);

    if(items.length){
      const grid = document.createElement("div");
      grid.className = "music-info-items";
      for(const item of items){
        const card = document.createElement("article");
        card.className = "music-info-item";
        if(Nonempty(item.title)){
          const heading = document.createElement("h3");
          if(Nonempty(item.href)) AddLink(heading, item.href, item.title);
          else setText(heading, item.title);
          card.appendChild(heading);
        }
        if(Nonempty(item.body)) AddText(card, "p", item.body);
        if(Nonempty(item.note)) AddText(card, "p", item.note);
        grid.appendChild(card);
      }
      content.appendChild(grid);
    }
    wrapper.appendChild(content);
    target.appendChild(wrapper);
  }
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
  ApplyContentTheme(data);
  RenderMiddleSections(data);
  await RenderCollection(data,settings);
  if(location.hash&&/^#[a-zA-Z][\w-]*$/.test(location.hash)){
    document.querySelector(location.hash)?.scrollIntoView({behavior:"smooth",block:"start"});
  }
}
Main().catch(error=>window.SiteErrors.Handle(error));


