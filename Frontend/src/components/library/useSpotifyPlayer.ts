import { useEffect, useRef, useState } from "react";
import { SpotifyApiError } from "@/lib/spotify";
import { loadPlaybackSdk, startPlayback } from "@/lib/spotify-player";
import type { PlaybackContext, PlaybackEvent, PlaybackState, SpotifyPlayer } from "@/lib/spotify-player";

const events: (keyof PlaybackEvent)[] = [
  "ready", "not_ready", "player_state_changed", "initialization_error",
  "authentication_error", "account_error", "playback_error", "autoplay_failed",
];

export function useSpotifyPlayer(token: string, enabled: boolean) {
  const latestToken = useRef(token);
  const player = useRef<SpotifyPlayer | null>(null);
  const pending = useRef<AbortController | null>(null);
  const [deviceId, setDeviceId] = useState<string>();
  const [snapshot, setSnapshot] = useState<{ state: PlaybackState; receivedAt: number } | null>(null);
  const [connectionError, setConnectionError] = useState("");
  const [playbackError, setPlaybackError] = useState("");
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    latestToken.current = token;
  }, [token]);

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    let instance: SpotifyPlayer | undefined;
    let timer: number | undefined;
    let unavailable = false;
    const fail = (message: string) => {
      if (!active) return;
      unavailable = true;
      window.clearTimeout(timer);
      setDeviceId(undefined);
      setSnapshot(null);
      setConnectionError(message);
    };

    void loadPlaybackSdk().then(async (sdk) => {
      if (!active) return;
      instance = new sdk.Player({
        name: "Inquiry",
        getOAuthToken: (callback) => callback(latestToken.current),
        enableMediaSession: true,
      });
      player.current = instance;
      instance.addListener("ready", ({ device_id }) => {
        if (!active) return;
        window.clearTimeout(timer);
        unavailable = false;
        setConnectionError("");
        setDeviceId(device_id);
      });
      instance.addListener("not_ready", () => fail("The browser player disconnected. Try reconnecting it."));
      instance.addListener("player_state_changed", (state) => {
        if (active && !unavailable) setSnapshot(state ? { state, receivedAt: Date.now() } : null);
      });
      instance.addListener("account_error", () => fail("In-browser playback requires Spotify Premium."));
      instance.addListener("initialization_error", () => fail("This browser could not start the Spotify player."));
      instance.addListener("authentication_error", () => fail("Spotify could not authorize the player. Try reconnecting it."));
      instance.addListener("playback_error", ({ message }) => {
        if (active) setPlaybackError(message || "Spotify could not play this track.");
      });
      instance.addListener("autoplay_failed", () => {
        if (active) setPlaybackError("Your browser paused playback. Press play to continue.");
      });
      timer = window.setTimeout(() => fail("The browser player did not connect. Try reconnecting it."), 15_000);
      if (!await instance.connect() && !unavailable) fail("Could not connect the browser player. Try reconnecting it.");
    }).catch((error: unknown) => {
      fail(error instanceof Error ? error.message : "Could not load the Spotify player.");
    });

    return () => {
      active = false;
      window.clearTimeout(timer);
      pending.current?.abort();
      if (instance) {
        events.forEach((event) => instance?.removeListener(event));
        instance.disconnect();
      }
      player.current = null;
    };
  }, [attempt, enabled]);

  async function run(action: (instance: SpotifyPlayer, signal: AbortSignal) => Promise<void>) {
    if (!player.current || !deviceId || pending.current) return;
    const operation = new AbortController();
    pending.current = operation;
    setBusy(true);
    setPlaybackError("");
    try {
      await action(player.current, operation.signal);
    } catch (error) {
      if (!operation.signal.aborted) {
        setPlaybackError(error instanceof SpotifyApiError && error.status === 429
          ? error.message
          : "Spotify could not complete playback. Try again or open the track in Spotify.");
      }
    } finally {
      if (pending.current === operation) {
        pending.current = null;
        if (!operation.signal.aborted) setBusy(false);
      }
    }
  }

  return {
    snapshot,
    ready: enabled && Boolean(deviceId),
    busy,
    connectionError,
    playbackError,
    retry: () => {
      pending.current?.abort();
      pending.current = null;
      setBusy(false);
      setDeviceId(undefined);
      setSnapshot(null);
      setConnectionError("");
      setPlaybackError("");
      setAttempt((current) => current + 1);
    },
    play: (context: PlaybackContext) => run(async (instance, signal) => {
      await instance.activateElement();
      if (deviceId) await startPlayback(latestToken.current, deviceId, context, signal);
    }),
    toggle: () => run(async (instance) => {
      await instance.activateElement();
      await instance.togglePlay();
    }),
    previous: () => run((instance) => instance.previousTrack()),
    next: () => run((instance) => instance.nextTrack()),
    seek: (position: number) => run((instance) => instance.seek(position)),
  };
}

export type LibraryPlayer = ReturnType<typeof useSpotifyPlayer>;
