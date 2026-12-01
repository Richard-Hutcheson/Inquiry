import { spotifyRequest } from "@/lib/spotify";

type PlayingTrack = {
  uri: string;
  name: string;
  artists: { name: string }[];
  album: { images: { url: string }[] };
};

export type PlaybackState = {
  paused: boolean;
  position: number;
  duration: number;
  track_window: { current_track: PlayingTrack };
  disallows: Partial<Record<"pausing" | "resuming" | "seeking" | "skipping_next" | "skipping_prev", boolean>>;
};

type PlaybackEvent = {
  ready: { device_id: string };
  not_ready: { device_id: string };
  player_state_changed: PlaybackState | null;
  initialization_error: { message: string };
  authentication_error: { message: string };
  account_error: { message: string };
  playback_error: { message: string };
  autoplay_failed: null;
};

type SpotifyPlayer = {
  addListener: <Event extends keyof PlaybackEvent>(event: Event, callback: (data: PlaybackEvent[Event]) => void) => void;
  removeListener: (event: keyof PlaybackEvent) => void;
  connect: () => Promise<boolean>;
  disconnect: () => void;
  activateElement: () => Promise<void>;
  togglePlay: () => Promise<void>;
  previousTrack: () => Promise<void>;
  nextTrack: () => Promise<void>;
  seek: (position: number) => Promise<void>;
};

type PlayerOptions = {
  name: string;
  getOAuthToken: (callback: (token: string) => void) => void;
  enableMediaSession: boolean;
};

declare global {
  interface Window {
    Spotify?: { Player: new (options: PlayerOptions) => SpotifyPlayer };
    onSpotifyWebPlaybackSDKReady?: () => void;
  }
}

let sdkLoad: Promise<NonNullable<Window["Spotify"]>> | undefined;

export function loadPlaybackSdk() {
  if (window.Spotify?.Player) return Promise.resolve(window.Spotify);
  if (sdkLoad) return sdkLoad;

  sdkLoad = new Promise<NonNullable<Window["Spotify"]>>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://sdk.scdn.co/spotify-player.js";
    script.async = true;
    const fail = () => {
      window.clearTimeout(timeout);
      window.onSpotifyWebPlaybackSDKReady = undefined;
      script.remove();
      reject(new Error("The Spotify player could not load. Check your connection and try again."));
    };
    const timeout = window.setTimeout(fail, 15_000);
    script.onerror = fail;
    window.onSpotifyWebPlaybackSDKReady = () => {
      if (!window.Spotify?.Player) return fail();
      window.clearTimeout(timeout);
      window.onSpotifyWebPlaybackSDKReady = undefined;
      resolve(window.Spotify);
    };
    document.head.append(script);
  }).catch((error: unknown) => {
    sdkLoad = undefined;
    throw error;
  });
  return sdkLoad;
}

export type PlaybackContext = { uris: string[] } | { context_uri: string; offset: { position: number } };

export function startPlayback(token: string, deviceId: string, context: PlaybackContext, signal: AbortSignal) {
  return spotifyRequest<void>(token, `/me/player/play?device_id=${encodeURIComponent(deviceId)}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(context),
    signal,
  });
}

export type { SpotifyPlayer, PlaybackEvent };
