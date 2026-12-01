export type AudioFeatures = Partial<Record<
  "tempo" | "key" | "mode" | "loudness" | "danceability" | "energy" |
  "valence" | "acousticness" | "instrumentalness" | "liveness" | "speechiness",
  number
>>;

export class ReccoBeatsApiError extends Error {
  constructor(public status: number) {
    super(`ReccoBeats request failed (${status}).`);
  }
}

export async function getAudioFeatures(spotifyTrackId: string, signal: AbortSignal): Promise<AudioFeatures | null> {
  const url = new URL("https://api.reccobeats.com/v1/audio-features");
  url.searchParams.set("ids", spotifyTrackId);

  const response = await fetch(url, { signal, credentials: "omit" });
  if (response.status === 404) return null;
  if (!response.ok) throw new ReccoBeatsApiError(response.status);

  const result = (await response.json()) as { content: AudioFeatures[] };
  if (!Array.isArray(result?.content)) throw new Error("Invalid ReccoBeats audio features response.");
  return result.content[0] ?? null;
}
