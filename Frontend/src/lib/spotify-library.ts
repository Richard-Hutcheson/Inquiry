import { SpotifyApiError, spotifyRequest } from "@/lib/spotify";

type SpotifyImage = { url: string };
type SpotifyLink = { external_urls?: { spotify?: string } };

export type SpotifyArtist = SpotifyLink & { name: string };

export type SpotifyTrack = SpotifyLink & {
  id: string | null;
  uri: string;
  type: "track";
  name: string;
  artists: SpotifyArtist[];
  album: SpotifyLink & {
    name: string;
    images: SpotifyImage[];
    release_date?: string;
    album_type?: string;
  };
  duration_ms: number;
  track_number?: number;
  disc_number?: number;
  explicit?: boolean;
  popularity?: number;
  external_ids?: { isrc?: string; ean?: string; upc?: string };
  is_local?: boolean;
  is_playable?: boolean;
  restrictions?: { reason: string };
};

export type SpotifyPlaylist = SpotifyLink & {
  id: string;
  uri: string;
  name: string;
  images?: SpotifyImage[] | null;
  owner?: { display_name?: string };
};

export type TrackEntry = { track: SpotifyTrack; addedAt?: string; position: number };

type RawTrackEntry = {
  item?: SpotifyTrack | { type: string; artists?: never } | null;
  track?: SpotifyTrack | { type: string; artists?: never } | null;
  added_at?: string;
  is_local?: boolean;
};

export type SpotifyPage<T> = { items: T[]; next: string | null; total: number; offset: number };
export type GetPage<T> = (token: string, path: string, signal: AbortSignal) => Promise<SpotifyPage<T>>;

export const playlistsPath = "/me/playlists?limit=50";
export const savedTracksPath = "/me/tracks?limit=50";

export function playlistItemsPath(id: string) {
  return `/playlists/${encodeURIComponent(id)}/items?limit=50`;
}

export const getPlaylists: GetPage<SpotifyPlaylist> = async (token, path, signal) => {
  const page = await spotifyRequest<SpotifyPage<SpotifyPlaylist | null>>(token, path, { signal });
  return { ...page, items: page.items.filter((playlist) => playlist !== null) };
};

export const getTrackEntries: GetPage<TrackEntry> = async (token, path, signal) => {
  let page: SpotifyPage<RawTrackEntry | null>;
  try {
    page = await spotifyRequest(token, path, { signal });
  } catch (error) {
    // Some older integrations still use the original playlist tracks endpoint.
    if (!(error instanceof SpotifyApiError) || error.status !== 404 || !path.startsWith("/playlists/")) throw error;
    const legacyPath = path.replace(/\/items(?=\?|$)/, "/tracks");
    if (legacyPath === path) throw error;
    page = await spotifyRequest(token, legacyPath, { signal });
  }
  const items = page.items.flatMap((entry, index) => {
    const track = entry?.item ?? entry?.track;
    if (track?.type !== "track" || !track.artists || !track.album) return [];
    return [{
      track: entry?.is_local ? { ...track, is_local: true } : track,
      addedAt: entry?.added_at,
      position: page.offset + index,
    }];
  });
  return { ...page, items };
};

export function getTrack(token: string, id: string, signal: AbortSignal) {
  return spotifyRequest<SpotifyTrack>(token, `/tracks/${encodeURIComponent(id)}`, { signal });
}

export function canPlayTrack(track: SpotifyTrack) {
  return Boolean(track.id && track.uri && !track.is_local && track.is_playable !== false && !track.restrictions);
}

export function formatDuration(ms: number) {
  const seconds = Math.floor(Math.max(0, ms) / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

export function normalizeSearch(value: string) {
  return value.normalize("NFKD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();
}

export function spotifyLink(item: SpotifyLink, type: "track" | "playlist") {
  const url = item.external_urls?.spotify;
  return url?.startsWith(`https://open.spotify.com/${type}/`) ? url : undefined;
}
