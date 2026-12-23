import {buildSong, coverPath} from "./song.js";

function element(tag, className, text = ""){
    const node = document.createElement(tag);
    if(className) node.className = className;
    if(text) node.textContent = text;
    return node;
}

export function setCount(text = ""){
    document.querySelector("[data-albums-count]").textContent = text;
}

export function buildSongList(title, entries, {config, lightbox, navigateToAlbum}){
    const section = element("section", "library-section");
    section.appendChild(element("h2", "library-heading", title));
    const header = element("div", "library-table-heading");
    for(const [className, label] of [["",""],["",config.labels.song],["library-song-album",config.labels.album],["",config.labels.length],["",""]]){
        header.appendChild(element("span", className, label || ""));
    }
    header.setAttribute("aria-hidden", "true");
    section.appendChild(header);
    const rows = element("div", "library-rows");
    for(const entry of entries){
        rows.appendChild(buildSong(entry.song, entry.albumId, entry.albumRoot, lightbox, {album:entry.album, config, navigateToAlbum}));
    }
    section.appendChild(rows);
    return section;
}

export function buildAlbumGrid(title, albums, navigateToAlbum){
    const section = element("section", "library-section");
    section.appendChild(element("h2", "library-heading", title));
    const grid = element("div", "library-album-grid");
    for(const {album, albumId, albumRoot, category} of albums){
        const button = element("button", "library-album-card");
        button.type = "button";
        const art = element("div", "library-album-art");
        if(album.cover){
            const image = element("img");
            image.src = coverPath(albumRoot, album.cover);
            image.alt = "";
            image.loading = "lazy";
            image.addEventListener("error", () => image.hidden = true);
            art.appendChild(image);
        }
        button.append(art, element("h3", "", album.title || albumId), element("p", "", category || ""));
        button.addEventListener("click", () => navigateToAlbum(albumId));
        grid.appendChild(button);
    }
    section.appendChild(grid);
    return section;
}

function normalize(value){
    return String(value ?? "").normalize("NFKD").toLowerCase().replace(/['’]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

export function matchesQuery(query, ...fields){
    const haystack = normalize(fields.flat(Infinity).join(" "));
    const words = normalize(query).split(/\s+/).filter(Boolean);
    return words.length > 0 && words.every(word => haystack.includes(word));
}
