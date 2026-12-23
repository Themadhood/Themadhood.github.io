import {loadJson, normalizeAlbumId, normalizeSongId, songPathId} from "./helpers.js";

export async function loadSingleAlbum(albumId, {albumIndex, config}){
    const normalizedAlbumId = normalizeAlbumId(albumId);
    if(!albumIndex.has(normalizedAlbumId)){
        throw new Error(`Album is not listed in AlbumsMenu.json: ${normalizedAlbumId}`);
    }

    const albumRoot = `${config.albumsRoot}/${normalizedAlbumId}`;
    const album = await loadJson(`${albumRoot}/Album.json`);
    const songPaths = Array.isArray(album.songs) ? album.songs : [];

    const songResults = await Promise.allSettled(
        songPaths.map(async path => {
            const song = await loadJson(`${albumRoot}/${path}`);
            song._pathId = songPathId(path);
            return song;
        })
    );

    const songs = [];
    songResults.forEach((result, index) => {
        if(result.status === "fulfilled"){
            songs.push(result.value);
        }else{
            console.warn(`Song could not be loaded: ${normalizedAlbumId}/${songPaths[index]}`, result.reason);
        }
    });

    songs.sort((a, b) => Number(a?.details?.Track ?? 9999) - Number(b?.details?.Track ?? 9999));

    return {albumId: normalizedAlbumId, albumRoot, album, songs, category: albumIndex.get(normalizedAlbumId)?.category, incomplete: songs.length !== songPaths.length};
}

export function findListedSongPath(album, requestedSongId){
    const requested = normalizeSongId(requestedSongId);
    if(!requested) return null;

    const paths = Array.isArray(album?.songs) ? album.songs : [];
    return paths.find(path => songPathId(path) === requested) || null;
}

