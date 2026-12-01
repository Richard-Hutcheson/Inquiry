import { useRef, useState } from "react";
import { Disc3, Heart, ListMusic } from "lucide-react";
import { SpotifyApiError } from "@/lib/spotify";
import { getPlaylists, normalizeSearch, playlistsPath, spotifyLink } from "@/lib/spotify-library";
import type { SpotifyPlaylist, TrackEntry } from "@/lib/spotify-library";
import { LibraryPlayer } from "./LibraryPlayer";
import { LibrarySearch } from "./LibrarySearch";
import { TrackCollection } from "./TrackCollection";
import { TrackDetails } from "./TrackDetails";
import { useSpotifyPages } from "./useSpotifyPages";
import { useSpotifyPlayer } from "./useSpotifyPlayer";
import "./library.css";

export function SpotifyLibrary({ token, scopes, onReconnect, authError }: {
  token: string;
  scopes: string[];
  onReconnect: () => void;
  authError: string;
}) {
  const [playlist, setPlaylist] = useState<SpotifyPlaylist | null>(null);
  const [playlistSearch, setPlaylistSearch] = useState("");
  const [selected, setSelected] = useState<TrackEntry | null>(null);
  const detailsPanel = useRef<HTMLElement>(null);
  const detailsTrigger = useRef<HTMLButtonElement>(null);
  const query = normalizeSearch(playlistSearch);
  const playlistPages = useSpotifyPages(token, playlistsPath, getPlaylists, Boolean(query));
  const playlists = query ? playlistPages.items.filter((item) => normalizeSearch(item.name).includes(query)) : playlistPages.items;
  const savedTracksEnabled = scopes.includes("user-library-read");
  const playbackEnabled = scopes.includes("streaming") && scopes.includes("user-modify-playback-state");
  const needsReconnect = !savedTracksEnabled || !playbackEnabled || !scopes.includes("playlist-read-collaborative");
  const player = useSpotifyPlayer(token, playbackEnabled);
  const fallbackUrl = selected ? spotifyLink(selected.track, "track") : undefined;

  function changeCollection(next: SpotifyPlaylist | null) {
    if (playlist?.id === next?.id) return;
    setPlaylist(next);
    setSelected(null);
  }

  function openDetails(entry: TrackEntry, trigger: HTMLButtonElement) {
    detailsTrigger.current = trigger;
    setSelected(entry);
    window.requestAnimationFrame(() => {
      detailsPanel.current?.focus({ preventScroll: true });
      if (window.matchMedia("(max-width: 920px)").matches) {
        detailsPanel.current?.scrollIntoView({ block: "start" });
      }
    });
  }

  return (
    <div id="spotify-library" className="spotify-library mx-auto w-full">
      {needsReconnect && (
        <div id="library-permissions" className="spotify-library__permissions flex flex-wrap items-center justify-between gap-2">
          <p className="spotify-library__permission-note text-sm">Reconnect Spotify to grant access to Liked Songs, collaborative playlists, and playback.</p>
          <button id="library-reconnect" className="spotify-library__reconnect library-link" type="button" onClick={onReconnect}>
            Reconnect Spotify
          </button>
        </div>
      )}
      {authError && <p id="spotify-error-message" className="spotify-library__auth-error library-note" role="alert">{authError}</p>}
      <div id="library-workspace" className="spotify-library__workspace">
        <nav id="library-navigation" className="spotify-library__navigation min-w-0" aria-label="Your library">
          <h2 id="library-navigation-title" className="spotify-library__navigation-title font-semibold">Your library</h2>
          <button id="library-liked-songs" className="spotify-library__liked library-collection-button" type="button"
            aria-current={playlist === null ? "true" : undefined} onClick={() => changeCollection(null)}>
            <span className="spotify-library__liked-mark library-artwork"><Heart size={15} aria-hidden="true" /></span>
            <span className="spotify-library__liked-name truncate">Liked Songs</span>
          </button>
          <h3 id="library-playlist-title" className="spotify-library__playlist-title font-semibold">Playlists</h3>
          <LibrarySearch id="playlist-search" label="Search playlists" value={playlistSearch} onChange={setPlaylistSearch} />
          {!!playlists.length && <ul id="library-playlists" className="spotify-library__playlists" aria-labelledby="library-playlist-title">
            {playlists.map((item) => (
              <li className="spotify-library__playlist" key={item.id} data-playlist-id={item.id}>
                <button className="spotify-library__playlist-button library-collection-button" type="button"
                  aria-current={playlist?.id === item.id ? "true" : undefined} title={item.name} onClick={() => changeCollection(item)}>
                  <span className="spotify-library__playlist-artwork library-artwork">
                    {item.images?.[0]?.url ? <img src={item.images[0].url} alt="" loading="lazy" /> : <ListMusic size={15} aria-hidden="true" />}
                  </span>
                  <span className="spotify-library__playlist-name truncate">{item.name}</span>
                </button>
              </li>
            ))}
          </ul>}
          {playlistPages.loading && <p id="library-playlist-loading" className="spotify-library__playlist-loading library-note" role="status">
            {query ? "Searching playlists…" : "Loading playlists…"}
          </p>}
          {!playlists.length && !playlistPages.loading && !playlistPages.error && (
            <p id="library-playlist-empty" className="spotify-library__playlist-empty library-note">
              {query ? "No playlists match your search." : "No playlists in your Spotify library."}
            </p>
          )}
          {playlistPages.error && <p id="library-playlist-error" className="spotify-library__playlist-error library-note" role="alert">
            {playlistPages.error instanceof SpotifyApiError && playlistPages.error.status === 429
              ? playlistPages.error.message
              : "Could not load playlists from Spotify."}
          </p>}
          {playlistPages.hasMore && !playlistPages.loading && (
            <button id="library-playlist-load-more" className="spotify-library__playlist-load-more library-link" type="button"
              onClick={playlistPages.loadMore}>{playlistPages.error ? "Retry loading playlists" : "Load more playlists"}</button>
          )}
        </nav>

        <TrackCollection key={playlist?.id ?? `liked-${savedTracksEnabled}`} token={token} playlist={playlist}
          savedTracksEnabled={savedTracksEnabled} selected={selected} onSelect={openDetails} player={player} />

        <aside id="library-track-details" className="spotify-library__details track-details min-w-0" data-open={Boolean(selected)}
          ref={detailsPanel} tabIndex={-1} aria-labelledby={selected ? "track-details-title" : "track-details-placeholder-title"}
          onKeyDown={(event) => {
            if (event.key === "Escape" && selected) {
              setSelected(null);
              detailsTrigger.current?.focus();
            }
          }}>
          {selected ? <TrackDetails key={`${playlist?.id ?? "liked"}-${selected.position}`} token={token} entry={selected}
            onClose={() => {
              setSelected(null);
              detailsTrigger.current?.focus();
            }} /> : (
            <div id="track-details-placeholder" className="track-details__placeholder">
              <Disc3 size={25} aria-hidden="true" />
              <h2 id="track-details-placeholder-title" className="track-details__placeholder-title font-semibold">Track details</h2>
              <p className="track-details__placeholder-note library-note">Select a track to see its credits, release details, and musical stats.</p>
            </div>
          )}
        </aside>
      </div>
      <LibraryPlayer player={player} enabled={playbackEnabled} fallbackUrl={fallbackUrl} />
    </div>
  );
}
