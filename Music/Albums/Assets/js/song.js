import {normalizeSongId, buildShareButton, addTextBlock, buildMeta, buildCover} from "./helpers.js";
import {buildLyricsDropdown} from "./lyric.js";
import {buildSoundCloudPlayer} from "./soundcloud.js";

export function coverPath(albumRoot, cover){
    if(!cover) return "";
    return /^(https?:\/\/|\/)/i.test(cover) ? cover : `${albumRoot}/${cover}`;
}

export function buildSong(song, albumId, albumRoot, lightbox, {album = {}, config = {}, navigateToAlbum = null} = {}){
    const block = document.createElement("article");
    block.className = "library-song";
    const routeSongId = normalizeSongId(song?.id || song?._pathId || "");
    block.id = `${albumId}--${routeSongId}`;
    block.dataset.songId = routeSongId;
    block.dataset.albumId = albumId;

    const button = document.createElement("button");
    button.type = "button";
    button.className = "library-song-row";
    button.setAttribute("aria-expanded", "false");
    button.setAttribute("aria-controls", `${block.id}--details`);

    const albumTitle = song.details?.Album || album.title || albumId;
    const art = document.createElement("span");
    art.className = "library-song-art";
    const artPath = coverPath(albumRoot, song.cover || album.cover) || song.image || "";
    if(artPath){
        const image = document.createElement("img");
        image.src = artPath;
        image.alt = "";
        image.loading = "lazy";
        image.addEventListener("error", () => image.hidden = true);
        art.appendChild(image);
    }
    const name = document.createElement("span");
    name.className = "library-song-name";
    name.textContent = song.title || config.labels?.song || "Song";
    const albumCell = document.createElement("span");
    albumCell.className = "library-song-album";
    albumCell.textContent = albumTitle;
    const duration = document.createElement("span");
    duration.className = "library-song-length";
    duration.textContent = song.details?.Length || "—";
    const icon = document.createElement("span");
    icon.className = "library-song-icon";
    icon.setAttribute("aria-hidden", "true");
    icon.textContent = "+";
    button.append(art, name, albumCell, duration, icon);

    const body = document.createElement("div");
    body.className = "library-song-details showcase-dropdown-body";
    body.id = `${block.id}--details`;
    body.hidden = true;

    // Build details and the player only when a listener opens the track.
    // Removing the player on collapse also stops its playback.
    function populate(){
        const inner = document.createElement("div");
        inner.className = "showcase-item-inner";
        if(artPath){
            inner.appendChild(buildCover(artPath, song.title || "Song cover", lightbox, song.imageMax || 200));
        }
        const content = document.createElement("div");
        content.className = "showcase-content";
        const heading = document.createElement("h3");
        heading.className = "showcase-title";
        heading.textContent = song.title || "Song";
        const actions = document.createElement("div");
        actions.className = "library-song-actions";
        if(navigateToAlbum){
            const albumButton = document.createElement("button");
            albumButton.type = "button";
            albumButton.className = "library-text-button";
            albumButton.textContent = config.labels?.viewAlbum || "View album ↗";
            albumButton.addEventListener("click", () => navigateToAlbum(albumId, routeSongId));
            actions.appendChild(albumButton);
        }
        actions.appendChild(buildShareButton({albumId, songId: routeSongId, title: song.title || "Song"}));
        if(config.showExternalLinks && song.href){
            const link = document.createElement("a");
            link.className = "library-text-button";
            link.href = song.href;
            link.target = "_blank";
            link.rel = "noopener noreferrer";
            link.textContent = config.labels?.openExternal || "Listen on Spotify ↗";
            actions.appendChild(link);
        }
        content.append(heading, actions);
        addTextBlock(content, "About", song.about);
        addTextBlock(content, "Description", song.description);
        const meta = buildMeta({...song.details, Album: albumTitle});
        if(meta) content.appendChild(meta);
        const player = buildSoundCloudPlayer(song.soundcloud, song.title);
        if(player) content.appendChild(player);
        if(Array.isArray(song.lyrics) && song.lyrics.length) content.appendChild(buildLyricsDropdown(song.lyrics));
        inner.appendChild(content);
        body.appendChild(inner);
    }

    function toggleSong(forceOpen = null){
        const open = forceOpen === null ? button.getAttribute("aria-expanded") !== "true" : Boolean(forceOpen);
        if(open && body.hidden) populate();
        if(!open) body.replaceChildren();
        button.setAttribute("aria-expanded", String(open));
        body.hidden = !open;
        icon.textContent = open ? "−" : "+";
    }
    button.addEventListener("click", () => toggleSong());
    block._openSong = () => toggleSong(true);
    block.append(button, body);
    return block;
}
