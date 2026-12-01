import { useEffect, useState } from "react";
import { AudioLines, ExternalLink, Music2, X } from "lucide-react";
import { getAudioFeatures, ReccoBeatsApiError } from "@/lib/reccobeats";
import type { AudioFeatures } from "@/lib/reccobeats";
import { SpotifyApiError } from "@/lib/spotify";
import { formatDuration, getTrack, spotifyLink } from "@/lib/spotify-library";
import type { SpotifyTrack, TrackEntry } from "@/lib/spotify-library";

const noteNames = ["C", "C♯", "D", "E♭", "E", "F", "F♯", "G", "A♭", "A", "B♭", "B"];
const percentage = (value: number) => `${Math.round(value * 100)}%`;
const featureLabels: { field: keyof AudioFeatures; label: string; format: (value: number) => string }[] = [
  { field: "tempo", label: "Tempo", format: (value) => `${Math.round(value)} BPM` },
  { field: "key", label: "Key", format: (value) => noteNames[value] ?? "Unknown" },
  { field: "mode", label: "Mode", format: (value) => ["Minor", "Major"][value] ?? "Unknown" },
  { field: "loudness", label: "Loudness", format: (value) => `${value.toFixed(1)} dB` },
  { field: "energy", label: "Energy", format: percentage },
  { field: "danceability", label: "Danceability", format: percentage },
  { field: "valence", label: "Musical positivity", format: percentage },
  { field: "acousticness", label: "Acousticness", format: percentage },
  { field: "instrumentalness", label: "Instrumentalness", format: percentage },
  { field: "liveness", label: "Liveness", format: percentage },
  { field: "speechiness", label: "Speechiness", format: percentage },
];

type FeatureFailure = { message: string; retryable: boolean };
type FeatureResult = { values: AudioFeatures | null; failure?: FeatureFailure };

function describeFeatureFailure(error: unknown): FeatureFailure {
  if (error instanceof ReccoBeatsApiError) {
    return {
      message: error.status === 429
        ? "ReccoBeats is limiting requests. Try again in a moment."
        : `Could not load musical stats from ReccoBeats (HTTP ${error.status}).`,
      retryable: error.status === 429 || error.status >= 500,
    };
  }
  return { message: "Could not load musical stats from ReccoBeats.", retryable: true };
}

export function TrackDetails({ token, entry, onClose }: {
  token: string;
  entry: TrackEntry;
  onClose: () => void;
}) {
  const [details, setDetails] = useState<SpotifyTrack>();
  const [detailsError, setDetailsError] = useState("");
  const [features, setFeatures] = useState<FeatureResult>();
  const [attempt, setAttempt] = useState(0);
  const trackId = entry.track.is_local ? null : entry.track.id;
  const track = details ?? entry.track;

  useEffect(() => {
    if (!trackId) return;
    const controller = new AbortController();
    const { signal } = controller;
    void getTrack(token, trackId, signal).then((result) => {
      if (!signal.aborted) {
        setDetails(result);
        setDetailsError("");
      }
    }).catch((error: unknown) => {
      if (!signal.aborted) setDetailsError(error instanceof SpotifyApiError && error.status === 429
        ? error.message
        : "Showing the metadata available in your library.");
    });
    return () => controller.abort();
  }, [token, trackId]);

  useEffect(() => {
    if (!trackId) return;
    const controller = new AbortController();
    const { signal } = controller;
    void getAudioFeatures(trackId, signal).then((values) => {
      if (!signal.aborted) setFeatures({ values });
    }).catch((error: unknown) => {
      if (signal.aborted) return;
      setFeatures({ values: null, failure: describeFeatureFailure(error) });
    });
    return () => controller.abort();
  }, [attempt, trackId]);

  const artwork = track.album.images?.[0]?.url;
  const url = spotifyLink(track, "track");
  const metadata = [
    ["Album", track.album.name],
    ["Release date", track.album.release_date],
    ["Release type", track.album.album_type],
    ["Duration", formatDuration(track.duration_ms)],
    ["Track", track.track_number],
    ["Disc", track.disc_number],
    ["Explicit", track.explicit === undefined ? undefined : track.explicit ? "Yes" : "No"],
    ["Popularity", track.popularity === undefined ? undefined : `${track.popularity} / 100`],
    ["ISRC", track.external_ids?.isrc],
    ["EAN", track.external_ids?.ean],
    ["UPC", track.external_ids?.upc],
    ["Added", entry.addedAt?.slice(0, 10)],
    ["Availability", track.is_local ? "Local file" : track.is_playable === false || track.restrictions ? "Restricted" : undefined],
  ];
  const stats = featureLabels.flatMap(({ field, label, format }) => {
    const value = features?.values?.[field];
    return typeof value === "number" && Number.isFinite(value) ? [[label, format(value)]] : [];
  });

  return (
    <>
      <div id="track-details-header" className="track-details__header flex items-center justify-between gap-2">
        <h2 id="track-details-title" className="track-details__title font-semibold">Track details</h2>
        <button id="track-details-close" className="track-details__close library-icon-button" type="button"
          onClick={onClose} aria-label="Close track details"><X size={17} /></button>
      </div>
      <div id="track-details-identity" className="track-details__identity flex items-center gap-3">
        <div id="track-details-artwork" className="track-details__artwork library-artwork">
          {artwork ? <img src={artwork} alt="" /> : <Music2 size={22} aria-hidden="true" />}
        </div>
        <div id="track-details-credit" className="track-details__credit min-w-0">
          <h3 id="track-details-name" className="track-details__name font-semibold break-words">{track.name}</h3>
          <p id="track-details-artists" className="track-details__artists text-sm text-muted-foreground break-words">
            {track.artists.map((artist) => artist.name).join(", ")}
          </p>
        </div>
      </div>
      {url && <a id="track-details-spotify-link" className="track-details__spotify-link library-link" href={url}
        target="_blank" rel="noreferrer">Open track in Spotify <ExternalLink size={13} aria-hidden="true" /></a>}
      <dl id="track-details-metadata" className="track-details__metadata library-facts">
        {metadata.filter(([, value]) => value !== undefined && value !== "").map(([label, value]) => (
          <div className="track-details__fact library-facts__row" key={label}>
            <dt className="track-details__fact-name">{label}</dt>
            <dd className="track-details__fact-value">{value}</dd>
          </div>
        ))}
      </dl>
      {detailsError && <p id="track-details-metadata-status" className="track-details__metadata-status library-note">{detailsError}</p>}
      <section id="track-audio-features" className="track-details__features" aria-labelledby="track-audio-features-title">
        <h3 id="track-audio-features-title" className="track-details__features-title flex items-center gap-2 font-semibold">
          <AudioLines size={17} aria-hidden="true" /> Musical stats
        </h3>
        {stats.length > 0 ? (
          <dl id="track-audio-feature-values" className="track-details__feature-values library-facts">
            {stats.map(([label, value]) => (
              <div className="track-details__feature library-facts__row" key={label}>
                <dt className="track-details__feature-name">{label}</dt>
                <dd className="track-details__feature-value">{value}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p id="track-audio-features-status" className="track-details__features-status library-note" role="status">
            {!trackId ? "Musical stats are unavailable for this track." : features
              ? features.failure?.message ?? "ReccoBeats has no musical stats for this track."
              : "Loading musical stats…"}
          </p>
        )}
        {features?.failure?.retryable && <button id="track-audio-features-retry" className="track-details__features-retry library-link"
          type="button" onClick={() => { setFeatures(undefined); setAttempt((count) => count + 1); }}>Retry musical stats</button>}
      </section>
    </>
  );
}
