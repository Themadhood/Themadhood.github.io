import {buildShareButton, buildMeta, addTextBlock} from "./helpers.js";
import {coverPath} from "./song.js";

function get(selector){
    return document.querySelector(selector);
}

export function renderHero({config, albumData, featuredData, brand, lightbox, navigateToFeatured, navigateToAll, navigateToAlbum}){
    const hero = get("[data-albums-hero]");
    const options = config.hero || {};
    hero.hidden = options.enabled === false;
    const selected = Boolean(albumData);
    const data = albumData || featuredData;
    const {album, albumId, albumRoot, category} = data || {};
    hero.classList.toggle("is-album-selected", selected);
    get("[data-hero-eyebrow]").textContent = selected ? (category || config.labels.album) : options.eyebrow || "";
    get("[data-hero-title]").textContent = selected ? (album.title || albumId) : options.headline || "";
    const description = get("[data-hero-description]");
    description.replaceChildren();
    if(selected){
        const about = album.about;
        const body = Array.isArray(album.body) ? album.body : album.body ? [album.body] : [];
        addTextBlock(description, "", about || body[0]);
        const extra = about ? body : body.slice(1);
        if(extra.length){
            const more = document.createElement("details");
            const summary = document.createElement("summary");
            summary.textContent = config.labels.albumInfo || "More about this album";
            more.appendChild(summary);
            addTextBlock(more, "", extra);
            description.appendChild(more);
        }
    }else{
        addTextBlock(description, "", options.body);
    }

    const meta = get("[data-hero-meta]");
    meta.replaceChildren();
    if(selected){
        const details = buildMeta(album.details);
        if(details) meta.appendChild(details);
    }

    const actions = get("[data-hero-actions]");
    actions.replaceChildren();
    const primary = document.createElement("button");
    primary.type = "button";
    primary.className = "albums-btn primary";
    primary.textContent = selected ? options.backLabel || "Back to collection" : options.browseLabel || "Browse albums";
    primary.addEventListener("click", selected ? navigateToFeatured : navigateToAll);
    actions.appendChild(primary);
    if(selected){
        actions.appendChild(buildShareButton({albumId, title:album.title || albumId}));
        if(config.showExternalLinks && album.href){
            const link = document.createElement("a");
            link.className = "albums-btn";
            link.href = album.href;
            link.target = "_blank";
            link.rel = "noopener noreferrer";
            link.textContent = config.labels.openExternal;
            actions.appendChild(link);
        }
    }else if(options.artistHref && options.artistLabel){
        const link = document.createElement("a");
        link.className = "albums-btn";
        link.href = options.artistHref;
        link.textContent = options.artistLabel;
        actions.appendChild(link);
    }

    const art = get("[data-hero-cover]");
    const sleeve = get("[data-hero-sleeve]");
    const cover = album?.cover ? coverPath(albumRoot, album.cover) : brand?.logo || "";
    art.alt = album?.title ? `${album.title} album cover` : "";
    if(cover) art.src = cover;
    else art.removeAttribute("src");
    get("[data-hero-record]").hidden = !cover;
    sleeve.onclick = () => {
        if(!selected && albumId){navigateToAlbum(albumId); return;}
        if(cover) lightbox?.open([{src:cover, alt:art.alt}], 0, album?.title || "");
    };
    sleeve.setAttribute("aria-label", !selected && albumId ? `View ${album.title || albumId}` : art.alt || "View cover");
    const disc = get("[data-disc-label]");
    if(brand?.logo) disc.src = brand.logo;
    disc.hidden = !brand?.logo;
    get("[data-hero-caption]").textContent = album?.title ? (selected ? album.title : `${album.title} · ${options.featuredCaption || "featured album"}`) : "";
}
