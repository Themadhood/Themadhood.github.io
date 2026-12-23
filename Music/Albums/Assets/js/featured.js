import {loadJson, normalizeAlbumId, normalizeSongId} from "./helpers.js";
import {findListedSongPath} from "./album.js";

export async function loadFeatured({config, albumIndex}){
    const featured = await loadJson(config.featuredJson);
    const selections = Array.isArray(featured?.songs) ? featured.songs : [];
    const albumCache = new Map();
    const featuredSongs = [];

    for(const selection of selections){
        if(!selection || typeof selection !== "object") continue;

        const albumId = normalizeAlbumId(selection.album);
        const requestedSongId = normalizeSongId(selection.song);

        if(!albumId || !requestedSongId || !albumIndex.has(albumId)){
            console.warn(`Featured selection is not allowed by AlbumsMenu.json: ${albumId}/${requestedSongId}`);
            continue;
        }

        const albumRoot = `${config.albumsRoot}/${albumId}`;

        try{
            let album = albumCache.get(albumId);
            if(!album){
                album = await loadJson(`${albumRoot}/Album.json`);
                albumCache.set(albumId, album);
            }

            const listedSongPath = findListedSongPath(album, requestedSongId);
            if(!listedSongPath){
                console.warn(`Featured song is not listed in Album.json: ${albumId}/${requestedSongId}`);
                continue;
            }

            const song = await loadJson(`${albumRoot}/${listedSongPath}`);
            song._pathId = requestedSongId;
            const routeSongId = normalizeSongId(song?.id || requestedSongId);

            featuredSongs.push({albumId, songId: routeSongId, album, song, albumRoot});
        }catch(error){
            console.warn(`Featured song could not be loaded: ${albumId}/${requestedSongId}`, error);
        }
    }

    return featuredSongs;
}

