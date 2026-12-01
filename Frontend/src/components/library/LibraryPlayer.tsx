import { useEffect, useState } from "react";
import { ExternalLink, Music2, Pause, Play, SkipBack, SkipForward } from "lucide-react";
import { formatDuration } from "@/lib/spotify-library";
import type { LibraryPlayer as Player } from "./useSpotifyPlayer";

function PlaybackProgress({ player }: { player: Player }) {
  const [elapsed, setElapsed] = useState(0);
  const [seeking, setSeeking] = useState<number | null>(null);
  const { snapshot } = player;
  const playback = snapshot?.state;

  useEffect(() => {
    if (!snapshot || snapshot.state.paused) return;
    const timer = window.setInterval(() => setElapsed(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, [snapshot]);

  const duration = playback?.duration || 0;
  const position = playback ? Math.min(duration, playback.position + (
    playback.paused || !snapshot ? 0 : Math.max(0, elapsed - snapshot.receivedAt)
  )) : 0;
  const displayedPosition = seeking ?? position;
  function commitSeek() {
    if (seeking === null) return;
    void player.seek(seeking);
    setSeeking(null);
  }

  return (
    <div id="library-player-progress" className="library-player__progress flex items-center gap-2">
      <span className="library-player__elapsed library-numeric">{formatDuration(displayedPosition)}</span>
      <input id="library-player-seek" className="library-player__seek min-w-0 flex-1" type="range" min={0}
        max={duration || 1} step={1000} value={displayedPosition} aria-label="Seek in track"
        aria-valuetext={`${formatDuration(displayedPosition)} of ${formatDuration(duration)}`}
        disabled={!player.ready || !duration || player.busy || playback?.disallows?.seeking}
        onChange={(event) => setSeeking(event.currentTarget.valueAsNumber)}
        onPointerUp={commitSeek} onPointerCancel={() => setSeeking(null)}
        onKeyUp={commitSeek} onBlur={commitSeek} />
      <span className="library-player__duration library-numeric">{formatDuration(duration)}</span>
    </div>
  );
}

export function LibraryPlayer({ player, enabled, fallbackUrl }: {
  player: Player;
  enabled: boolean;
  fallbackUrl?: string;
}) {
  const playback = player.snapshot?.state;
  const track = playback?.track_window.current_track;
  const paused = playback?.paused ?? true;
  const disabled = !player.ready || !playback || player.busy;
  const status = player.playbackError || player.connectionError || (
    !enabled ? "Reconnect Spotify to enable playback." : player.ready ? "" : "Connecting browser player…"
  );
  const trackId = track?.uri.match(/^spotify:track:([a-zA-Z0-9]+)$/)?.[1];
  const spotifyUrl = trackId ? `https://open.spotify.com/track/${trackId}` : fallbackUrl;
  const artwork = track?.album?.images?.[0]?.url;

  return (
    <footer id="library-player" className="library-player" aria-label="Spotify player">
      <div id="library-player-inner" className="library-player__inner">
        <div id="library-player-track" className="library-player__track flex min-w-0 items-center gap-3">
          <div id="library-player-artwork" className="library-player__artwork library-artwork">
            {artwork ? <img src={artwork} alt="" /> : <Music2 size={17} aria-hidden="true" />}
          </div>
          <div id="library-player-credit" className="library-player__credit min-w-0">
            <p id="library-player-track-name" className="library-player__name truncate text-sm font-semibold">
              {track?.name ?? "Nothing playing"}
            </p>
            <p id="library-player-artists" className="library-player__artists truncate text-xs text-muted-foreground">
              {track ? track.artists.map((artist) => artist.name).join(", ") : "Play a track from your library"}
            </p>
          </div>
        </div>
        <div id="library-player-controls" className="library-player__controls flex items-center justify-center gap-1">
          <button id="library-player-previous" className="library-player__previous library-icon-button" type="button"
            aria-label="Previous track" disabled={disabled || playback?.disallows?.skipping_prev}
            onClick={() => void player.previous()}><SkipBack size={17} /></button>
          <button id="library-player-toggle" className="library-player__toggle library-icon-button" type="button"
            aria-label={paused ? "Resume playback" : "Pause playback"}
            disabled={disabled || (paused ? playback?.disallows?.resuming : playback?.disallows?.pausing)}
            onClick={() => void player.toggle()}>{paused ? <Play size={16} /> : <Pause size={16} />}</button>
          <button id="library-player-next" className="library-player__next library-icon-button" type="button"
            aria-label="Next track" disabled={disabled || playback?.disallows?.skipping_next}
            onClick={() => void player.next()}><SkipForward size={17} /></button>
        </div>
        <PlaybackProgress key={track?.uri} player={player} />
        <div id="library-player-actions" className="library-player__actions flex items-center gap-2">
          {player.connectionError && <button id="library-player-reconnect" className="library-player__reconnect library-link"
            type="button" onClick={player.retry}>Retry player</button>}
          {spotifyUrl && <a id="library-player-open-spotify" className="library-player__open-spotify library-icon-button"
            href={spotifyUrl} target="_blank" rel="noreferrer" aria-label="Open in Spotify" title="Open in Spotify">
            <ExternalLink size={16} />
          </a>}
        </div>
        {status && <p id="library-player-status" className="library-player__status library-note" role="status">{status}</p>}
      </div>
    </footer>
  );
}
