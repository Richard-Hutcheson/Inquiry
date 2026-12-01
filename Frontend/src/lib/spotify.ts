const clientId = import.meta.env.VITE_SPOTIFY_CLIENT_ID as string | undefined;
const redirectUri = import.meta.env.VITE_SPOTIFY_REDIRECT_URI as string | undefined;
const authEndpoint = "https://accounts.spotify.com/authorize";
const tokenEndpoint = "https://accounts.spotify.com/api/token";
const scopes = ["user-read-private", "user-read-email", "playlist-read-private", "playlist-modify-public", "playlist-modify-private"];

const verifierKey = "spotify_pkce_verifier";
export type SpotifyTokenResponse = { access_token: string; expires_in: number; token_type: string; refresh_token?: string };
const codeExchanges = new Map<string, Promise<SpotifyTokenResponse>>();
const tokenRefreshes = new Map<string, Promise<SpotifyTokenResponse>>();

export interface SpotifyUser {
  id: string;
  display_name: string;
  email?: string;
  images?: Array<{ url: string }>;
}

export function isSpotifyConfigured() {
  return Boolean(clientId && redirectUri);
}

function base64Url(bytes: Uint8Array) {
  let binary = "";
  bytes.forEach((byte) => (binary += String.fromCharCode(byte)));
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function sha256(value: string) {
  return crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
}

export async function loginWithSpotify() {
  if (!clientId || !redirectUri) {
    throw new Error("Set VITE_SPOTIFY_CLIENT_ID and VITE_SPOTIFY_REDIRECT_URI in the repository root .env file.");
  }

  const verifier = base64Url(crypto.getRandomValues(new Uint8Array(64)));
  const challenge = base64Url(new Uint8Array(await sha256(verifier)));
  sessionStorage.setItem(verifierKey, verifier);

  const params = new URLSearchParams({
    client_id: clientId,
    response_type: "code",
    redirect_uri: redirectUri,
    code_challenge_method: "S256",
    code_challenge: challenge,
    scope: scopes.join(" "),
  });
  window.location.assign(`${authEndpoint}?${params.toString()}`);
}

export function exchangeSpotifyCode(code: string): Promise<SpotifyTokenResponse> {
  const existingExchange = codeExchanges.get(code);
  if (existingExchange) return existingExchange;

  const exchange = exchangeSpotifyCodeOnce(code);
  codeExchanges.set(code, exchange);
  return exchange;
}

async function exchangeSpotifyCodeOnce(code: string): Promise<SpotifyTokenResponse> {
  if (!clientId || !redirectUri) throw new Error("Spotify client configuration is missing.");
  const verifier = sessionStorage.getItem(verifierKey);
  if (!verifier) throw new Error("Spotify login session expired. Please try again.");

  const response = await fetch(tokenEndpoint, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      grant_type: "authorization_code",
      code,
      redirect_uri: redirectUri,
      code_verifier: verifier,
    }),
  });
  sessionStorage.removeItem(verifierKey);
  if (!response.ok) {
    const details = (await response.json().catch(() => null)) as { error_description?: string; error?: string } | null;
    throw new Error(
      details?.error_description ??
        details?.error ??
        `Spotify token exchange failed (${response.status}).`,
    );
  }
  return (await response.json()) as SpotifyTokenResponse;
}

export async function getSpotifyProfile(token: string): Promise<SpotifyUser> {
  const response = await fetch("https://api.spotify.com/v1/me", {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) throw new Error(`Spotify profile request failed (${response.status}).`);
  return (await response.json()) as SpotifyUser;
}

export function refreshSpotifyToken(refreshToken: string): Promise<SpotifyTokenResponse> {
  const existing = tokenRefreshes.get(refreshToken);
  if (existing) return existing;
  const refresh = refreshSpotifyTokenOnce(refreshToken).finally(() => tokenRefreshes.delete(refreshToken));
  tokenRefreshes.set(refreshToken, refresh);
  return refresh;
}

async function refreshSpotifyTokenOnce(refreshToken: string): Promise<SpotifyTokenResponse> {
  if (!clientId) throw new Error("Spotify client configuration is missing.");
  const response = await fetch(tokenEndpoint, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      grant_type: "refresh_token",
      refresh_token: refreshToken,
    }),
  });
  if (!response.ok) throw new Error(`Spotify token refresh failed (${response.status}).`);
  return (await response.json()) as SpotifyTokenResponse;
}
