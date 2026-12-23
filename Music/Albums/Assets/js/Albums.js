import {loadHeaderFooter, HF_main} from "/GlobalAssets/HeaderFooter/Classic/HeaderFooter.js";
import {loadBranch} from "/GlobalAssets/JS/OpenJsons.js";
import {loadJson, buildAlbumIndex, getRoute, updateRoute, normalizeAlbumId, normalizeSongId, createLightbox, getContentHost, setStatus} from "./helpers.js";
import {buildMenu, setMenuActive} from "./menu.js";
import {loadFeatured} from "./featured.js";
import {loadSingleAlbum} from "./album.js";
import {renderHero} from "./albumDetail.js";
import {buildSongList, buildAlbumGrid, matchesQuery, setCount} from "./library.js";

const CONFIG_URL = new URL("../json/Config.json", import.meta.url);

let CONFIG, MENU, ALBUM_INDEX, LIGHTBOX, BRAND, featuredData;
let albumCache = new Map();
let collectionPromise = null;
let headersPromise = null;
let featuredPromise = null;
let activeRoute = {albumId:"", songId:"", all:false};
let renderToken = 0;
let searchTimer;

const get = selector => document.querySelector(selector);
const isEmbedded = () => new URLSearchParams(window.location.search).get("embed") === "1";
const isComingSoon = id => normalizeAlbumId(id) === "NEWALBUMCOMMING";
const isReleased = id => id && !isComingSoon(id);

function applyTheme(){
    const host = get("[data-albums-page]");
    for(const [group, values] of [["content", CONFIG.contentTheme], ["hero", CONFIG.hero?.colors]]){
        for(const [key, value] of Object.entries(values || {})){
            if(typeof value !== "string") continue;
            const cssKey = key.replace(/[A-Z]/g, char => "-" + char.toLowerCase());
            host.style.setProperty(`--albums-${group}-${cssKey}`, value);
        }
    }
}

async function loadHeaders(){
    if(!headersPromise){
        headersPromise = Promise.allSettled([...ALBUM_INDEX.keys()].filter(isReleased).map(loadAlbumHeader))
            .then(results => {
                const albums = results.filter(result => result.status === "fulfilled").map(result => result.value);
                const incomplete = albums.length !== results.length;
                if(incomplete) headersPromise = null;
                return {albums, incomplete};
            });
    }
    return headersPromise;
}

function loadAlbumHeader(albumId){
    const albumRoot = `${CONFIG.albumsRoot}/${albumId}`;
    return loadJson(`${albumRoot}/Album.json`).then(album => ({album, albumId, albumRoot, category: ALBUM_INDEX.get(albumId)?.category}));
}

function cachedAlbum(albumId){
    if(!albumCache.has(albumId)){
        const promise = loadSingleAlbum(albumId, {albumIndex:ALBUM_INDEX, config:CONFIG})
            .then(data => {if(data.incomplete) albumCache.delete(albumId); return data;})
            .catch(error => { albumCache.delete(albumId); throw error; });
        albumCache.set(albumId, promise);
    }
    return albumCache.get(albumId);
}

// Search uses the existing menu, album manifests and track files, not a second
// hand-maintained catalog. Only load the full catalog on the first search/browse.
function loadCollection(){
    if(!collectionPromise){
        collectionPromise = (async () => {
            const ids = [...ALBUM_INDEX.keys()].filter(isReleased);
            const albums = [];
            let incomplete = false;
            for(let i = 0; i < ids.length; i += 4){
                const results = await Promise.allSettled(ids.slice(i, i+4).map(cachedAlbum));
                for(const result of results){
                    if(result.status === "fulfilled"){
                        albums.push(result.value);
                        incomplete ||= result.value.incomplete;
                    }else{
                        incomplete = true;
                        console.warn("Album omitted from search:", result.reason);
                    }
                }
            }
            return {albums, incomplete};
        })();
        // A failed load is retried on the next search.
        collectionPromise.then(result => { if(result.incomplete) collectionPromise = null; }, () => {collectionPromise = null;});
    }
    return collectionPromise;
}

function featuredSongs(){
    if(!featuredPromise){
        featuredPromise = loadFeatured({config:CONFIG, albumIndex:ALBUM_INDEX}).catch(error => {featuredPromise = null; throw error;});
    }
    return featuredPromise;
}

function entries(data){
    return data.songs.map(song => ({albumId:data.albumId, albumRoot:data.albumRoot, album:data.album, song}));
}
function rowOptions(canNavigate = true){
    return {config:CONFIG, lightbox:LIGHTBOX, navigateToAlbum:canNavigate ? navigateToAlbum : null};
}
function displayHero(albumData = null){
    renderHero({config:CONFIG, albumData, featuredData, brand:BRAND, lightbox:LIGHTBOX,
        navigateToFeatured, navigateToAll, navigateToAlbum});
}
function scrollCatalog(){
    get("[data-albums-catalog]").scrollIntoView({behavior:"smooth", block:"start"});
}
function empty(message){
    const p = document.createElement("p");
    p.className = "library-empty";
    p.textContent = message;
    getContentHost().appendChild(p);
}

async function buildComingSoonLink(){
    // Use the existing shared placeholder (including its actual folder casing).
    const placeholder = await loadJson(CONFIG.comingSoonJson);
    const href = new URL(placeholder.href);
    if(href.protocol !== "https:") throw new Error("Invalid coming soon link.");
    const link = document.createElement("a");
    link.className = "albums-btn primary";
    link.href = href.href;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = placeholder.linkLabel;
    return link;
}

async function renderView({scroll = false} = {}){
    const token = ++renderToken;
    const host = getContentHost();
    const query = get("[data-albums-search]").value.trim();
    const {albumId, songId, all} = activeRoute;
    host.replaceChildren();
    setCount("");
    setMenuActive(albumId || null, all);
    setStatus(CONFIG.labels.loading);
    const comingSoon = isComingSoon(albumId);
    if(comingSoon) get("[data-albums-hero]").hidden = true;
    try{
        if(comingSoon && !query){
            const link = await buildComingSoonLink();
            if(token !== renderToken) return;
            host.appendChild(link);
            setStatus("");
            if(scroll) scrollCatalog();
            return;
        }

        let selected = null;
        if(isReleased(albumId) && ALBUM_INDEX.has(albumId)){
            selected = await cachedAlbum(albumId);
        }
        if(token !== renderToken) return;
        if(!comingSoon) displayHero(selected);

        if(query){
            const collection = await loadCollection();
            if(token !== renderToken) return;
            const albumResults = collection.albums.filter(data => matchesQuery(query, data.album.title, data.albumId, ALBUM_INDEX.get(data.albumId)?.categories, data.album.about, data.album.body));
            const trackResults = collection.albums.flatMap(data => entries(data).filter(entry => matchesQuery(query, entry.song.title, entry.song.about, entry.song.description, data.album.title, ALBUM_INDEX.get(data.albumId)?.categories)));
            if(albumResults.length) host.appendChild(buildAlbumGrid(CONFIG.labels.matchingAlbums, albumResults, navigateToAlbum));
            if(trackResults.length) host.appendChild(buildSongList(CONFIG.labels.searchResults, trackResults, rowOptions()));
            if(!albumResults.length && !trackResults.length) empty(CONFIG.labels.noMatches);
            setCount(`${trackResults.length} ${trackResults.length === 1 ? "song" : "songs"} · ${albumResults.length} ${albumResults.length === 1 ? "album" : "albums"}`);
            setStatus(collection.incomplete ? CONFIG.labels.searchLoadError : "", collection.incomplete);
        }else if(selected){
            host.appendChild(buildSongList(CONFIG.labels.trackList, entries(selected), rowOptions(false)));
            setCount(`${selected.songs.length} songs`);
            setStatus(selected.incomplete ? CONFIG.labels.searchLoadError : "", selected.incomplete);
            if(songId){
                const target = selected.songs.find(song => [normalizeSongId(song.id), normalizeSongId(song._pathId)].includes(songId));
                if(target){
                    const row = document.getElementById(`${selected.albumId}--${normalizeSongId(target.id || target._pathId)}`);
                    row?._openSong?.();
                    window.requestAnimationFrame(() => { if(token === renderToken) row?.scrollIntoView({behavior:"smooth", block:"center"}); });
                }
            }
            // Album navigation should reveal the newly selected hero, not skip past it.
            if(scroll && !songId) get("[data-albums-hero]").scrollIntoView({behavior:"smooth", block:"start"});
        }else if(all){
            const collection = await loadHeaders();
            if(token !== renderToken) return;
            host.appendChild(buildAlbumGrid(CONFIG.labels.allAlbums, collection.albums, navigateToAlbum));
            setCount(`${collection.albums.length} albums`);
            setStatus(collection.incomplete ? CONFIG.labels.searchLoadError : "", collection.incomplete);
            if(scroll) scrollCatalog();
        }else{
            const songs = await featuredSongs();
            if(token !== renderToken) return;
            if(songs.length) host.appendChild(buildSongList(CONFIG.labels.featuredCollection, songs, rowOptions()));
            else empty(CONFIG.labels.emptyFeatured);
            setCount(`${songs.length} songs`);
            setStatus("");
            if(scroll) scrollCatalog();
        }
    }catch(error){
        if(token !== renderToken) return;
        console.error(error);
        setStatus(albumId ? CONFIG.labels.albumLoadError : CONFIG.labels.featuredLoadError, true);
    }
}

function routeFromUrl(scroll = false){
    clearTimeout(searchTimer);
    const route = getRoute();
    const valid = isComingSoon(route.albumId) || (isReleased(route.albumId) && ALBUM_INDEX.has(route.albumId));
    activeRoute = {albumId:valid ? route.albumId : "", songId:valid ? route.songId : "", all:!valid && new URLSearchParams(window.location.search).get("view") === "albums"};
    get("[data-albums-search]").value = "";
    return renderView({scroll});
}
function navigateToFeatured(){
    updateRoute({push:true, view:null});
    return routeFromUrl(true);
}
function navigateToAll(){
    updateRoute({push:true, view:"albums"});
    return routeFromUrl(true);
}
function navigateToAlbum(albumId, songId = null){
    const key = normalizeAlbumId(albumId);
    if(!isComingSoon(key) && (!ALBUM_INDEX.has(key) || !isReleased(key))) return;
    updateRoute({albumId:key, songId:isComingSoon(key) ? null : songId, push:true, view:null});
    return routeFromUrl(true);
}

async function main(){
    CONFIG = await loadJson(CONFIG_URL);
    MENU = await loadJson(CONFIG.menuJson);
    ALBUM_INDEX = buildAlbumIndex(MENU);
    applyTheme();

    const url = new URL(window.location.href);
    if(!url.searchParams.has("branch")){
        url.searchParams.set("branch", "music");
        window.history.replaceState({}, "", url);
    }

    if(isEmbedded()){
        document.body.classList.add("albums-embedded");
        const settings = await loadBranch("music", "Settings");
        BRAND = settings.brand;
        window.SiteErrors.Ready(null, true);
    }else{
        await loadHeaderFooter();
        const response = await HF_main();
        BRAND = response.settings.brand;
    }

    buildMenu(MENU, {navigateToFeatured, navigateToAlbum, navigateToAll, labels:CONFIG.labels});
    LIGHTBOX = createLightbox();
    const featuredId = normalizeAlbumId(CONFIG.hero?.featuredAlbum);
    if(ALBUM_INDEX.has(featuredId) && isReleased(featuredId)){
        try{ featuredData = await loadAlbumHeader(featuredId); }
        catch(error){ console.warn("Featured cover could not be loaded.", error); }
    }
    const search = get("[data-albums-search]");
    search.placeholder = CONFIG.labels.searchPlaceholder;
    search.setAttribute("aria-label", CONFIG.labels.searchPlaceholder);
    search.addEventListener("input", () => {
        clearTimeout(searchTimer);
        // Invalidate earlier async renders as soon as text changes.
        renderToken++;
        searchTimer = setTimeout(() => renderView(), 180);
    });
    window.addEventListener("popstate", () => routeFromUrl());
    await routeFromUrl();
}
main().catch(error => window.SiteErrors.Handle(error));
