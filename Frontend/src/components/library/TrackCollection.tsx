import { useState } from "react";
import { ExternalLink, ListMusic, Music2, Pause, Play } from "lucide-react";
import { SpotifyApiError } from "@/lib/spotify";
import { canPlayTrack, formatDuration, getTrackEntries, normalizeSearch, playlistItemsPath, savedTracksPath, spotifyLink } from "@/lib/spotify-library";
import type { SpotifyPlaylist, TrackEntry } from "@/lib/spotify-library";
import { LibrarySearch } from "./LibrarySearch";
import { useSpotifyPages } from "./useSpotifyPages";
import type { LibraryPlayer } from "./useSpotifyPlayer";

export function TrackCollection({ token, playlist, savedTracksEnabled, selected, onSelect, player }: {
  token: string;
  playlist: SpotifyPlaylist | null;
  savedTracksEnabled: boolean;
  selected: TrackEntry | null;
  onSelect: (entry: TrackEntry, trigger: HTMLButtonElement) => void;
  player: LibraryPlayer;
}) {
  const [search, setSearch] = useState("");
  const searchQuery = normalizeSearch(search);
  const searchWords = searchQuery.split(/\s+/);
  const path = playlist ? playlistItemsPath(playlist.id) : savedTracksEnabled ? savedTracksPath : null;
  const pages = useSpotifyPages(token, path, getTrackEntries, Boolean(searchQuery));
  const visible = searchQuery ? pages.items.filter(({ track }) => {
    const text = normalizeSearch([track.name, ...track.artists.map((artist) => artist.name), track.album.name].join(" "));
    return searchWords.every((word) => text.includes(word));
  }) : pages.items;
  const forbidden = pages.error instanceof SpotifyApiError && pages.error.status === 403 && Boolean(playlist);
  const playlistUrl = playlist && spotifyLink(playlist, "playlist");
  const title = playlist?.name ?? "Liked Songs";
  const owner = playlist?.owner?.display_name;
  const playback = player.snapshot?.state;
  const count = pages.hasMore ? pages.total : pages.items.length;
  const countLabel = pages.hasMore && playlist ? "item" : "song";

  function play(entry: TrackEntry) {
    if (playback?.track_window.current_track.uri === entry.track.uri) {
      void player.toggle();
      return;
    }
    if (playlist?.uri) {
      void player.play({ context_uri: playlist.uri, offset: { position: entry.position } });
    } else {
      const position = pages.items.indexOf(entry);
      const queue = pages.items.slice(position).filter(({ track }) => canPlayTrack(track)).slice(0, 100);
      void player.play({ uris: queue.map(({ track }) => track.uri) });
    }
  }

  return (
    <section id="track-collection" className="track-collection min-w-0" aria-labelledby="track-collection-title">
      <div id="track-collection-heading" className="track-collection__heading flex items-center gap-3">
        <div id="track-collection-artwork" className="track-collection__artwork library-artwork">
          {playlist?.images?.[0]?.url ? <img src={playlist.images[0].url} alt="" /> : <ListMusic size={26} aria-hidden="true" />}
        </div>
        <div id="track-collection-credit" className="track-collection__credit min-w-0">
          <h1 id="track-collection-title" className="track-collection__title font-semibold break-words">{title}</h1>
          <p id="track-collection-description" className="track-collection__description text-sm text-muted-foreground">
            {owner || (playlist ? "Spotify playlist" : "Tracks saved to your Spotify library")}
          </p>
        </div>
      </div>
      {playlistUrl && <a id="track-collection-spotify-link" className="track-collection__spotify-link library-link"
        href={playlistUrl} target="_blank" rel="noreferrer">Open playlist in Spotify <ExternalLink size={13} aria-hidden="true" /></a>}
      {path && !forbidden && (
        <div id="track-collection-toolbar" className="track-collection__toolbar">
          <LibrarySearch id="track-search" label={playlist ? "Search in this playlist" : "Search liked songs"}
            value={search} onChange={setSearch} />
          <p id="track-collection-count" className="track-collection__count library-note library-numeric" role="status">
            {searchQuery
              ? pages.loading ? "Searching…" : pages.error ? "Search incomplete" : `${visible.length} ${visible.length === 1 ? "match" : "matches"}`
              : count === undefined ? "" : `${count} ${countLabel}${count === 1 ? "" : "s"}`}
          </p>
        </div>
      )}
      {visible.length > 0 && (
        <div id="track-collection-results" className="track-collection__results">
          <div id="track-collection-columns" className="track-collection__columns" aria-hidden="true">
            <span>Track</span><span>Album</span><span>Time</span>
          </div>
          <ul id="track-collection-list" className="track-collection__list" aria-label="Tracks">
            {visible.map((entry) => {
              const { track, position } = entry;
              const artwork = track.album.images?.[0]?.url;
              const current = playback?.track_window.current_track.uri === track.uri;
              const isPlaying = current && !playback?.paused;
              const action = isPlaying ? "Pause" : current ? "Resume" : "Play";
              const playable = canPlayTrack(track);
              return (
                <li className="track-row" key={position} data-track-position={position} data-selected={selected === entry}>
                  <button className="track-row__play library-icon-button" type="button" disabled={!player.ready || player.busy || !playable}
                    title={playable ? action : "Unavailable for browser playback"}
                    aria-label={`${action} ${track.name}`} onClick={() => play(entry)}>
                    {isPlaying ? <Pause size={15} /> : <Play size={15} />}
                  </button>
                  <button className="track-row__title flex min-w-0 items-center gap-2 text-left" type="button"
                    aria-label={`Details for ${track.name}`} aria-controls="library-track-details"
                    aria-expanded={selected === entry} onClick={(event) => onSelect(entry, event.currentTarget)}>
                    <span className="track-row__artwork library-artwork">
                      {artwork ? <img src={artwork} alt="" loading="lazy" /> : <Music2 size={14} aria-hidden="true" />}
                    </span>
                    <span className="track-row__credit min-w-0">
                      <span className="track-row__name block truncate font-medium" title={track.name}>{track.name}</span>
                      <span className="track-row__artists block truncate text-xs text-muted-foreground">
                        {track.artists.map((artist) => artist.name).join(", ")}
                      </span>
                    </span>
                  </button>
                  <span className="track-row__album truncate text-xs text-muted-foreground" title={track.album.name}>{track.album.name}</span>
                  <span className="track-row__duration library-numeric text-xs text-muted-foreground">{formatDuration(track.duration_ms)}</span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      {!path && <p id="track-collection-permission" className="track-collection__permission library-note">
        Reconnect Spotify to view your Liked Songs.
      </p>}
      {!visible.length && path && !pages.error && (
        <p id="track-collection-empty" className="track-collection__empty library-note">
          {pages.loading ? "Loading tracks…" : searchQuery ? "No tracks match your search."
            : pages.hasMore ? "No songs on this page. Load more to keep browsing." : "No songs to show in this collection."}
        </p>
      )}
      {pages.error && <p id="track-collection-error" className="track-collection__error library-note" role="alert">
        {forbidden ? "Spotify only shares track lists for playlists you own or collaborate on. You can still open this playlist in Spotify."
          : pages.error instanceof SpotifyApiError && pages.error.status === 429 ? pages.error.message : "Could not load tracks from Spotify."}
      </p>}
      {pages.hasMore && !pages.loading && !forbidden && (
        <button id="track-collection-load-more" className="track-collection__load-more library-link" type="button" onClick={pages.loadMore}>
          {pages.error ? "Retry loading tracks" : "Load more tracks"}
        </button>
      )}
    </section>
  );
}
