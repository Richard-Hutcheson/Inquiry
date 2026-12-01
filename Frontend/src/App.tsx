import { useCallback, useEffect, useRef, useState } from "react";
import { useAtom } from "jotai";
import { ArrowUpRight, Disc3, ExternalLink, Music2, Search, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SpotifyLibrary } from "@/components/library/SpotifyLibrary";
import {
	exchangeSpotifyCode,
	getGrantedScopes,
	getSpotifyProfile,
	isSpotifyConfigured,
	loginWithSpotify,
	refreshSpotifyToken,
	SpotifyApiError,
} from "@/lib/spotify";
import type { SpotifyTokenResponse } from "@/lib/spotify";
import { spotifyTokenAtom, spotifyUserAtom } from "@/state/spotify";

const sessionKey = "spotify_session";
const libraryPath = "/library";
type SpotifySession = { accessToken: string; refreshToken?: string; expiresAt: number; scopes?: string[] };

export default function App() {
	const [token, setToken] = useAtom(spotifyTokenAtom);
	const [user, setUser] = useAtom(spotifyUserAtom);
	const [error, setError] = useState("");
	const [profileMenuOpen, setProfileMenuOpen] = useState(false);
	const [signingIn, setSigningIn] = useState(() => new URLSearchParams(window.location.search).has("code"));
	const [session, setSession] = useState<SpotifySession | null>(() => {
		try {
			const saved = JSON.parse(sessionStorage.getItem(sessionKey) ?? "null") as SpotifySession | null;
			return saved && typeof saved.accessToken === "string" && typeof saved.expiresAt === "number" ? saved : null;
		} catch {
			return null;
		}
	});
	const generation = useRef(0);
	const configured = isSpotifyConfigured();

	const logout = useCallback(() => {
		generation.current += 1;
		sessionStorage.removeItem(sessionKey);
		setSession(null);
		setToken(null);
		setUser(null);
		setError("");
		window.history.replaceState(null, "", "/");
	}, [setToken, setUser]);

	function saveSession(result: SpotifyTokenResponse, previous?: SpotifySession) {
		const next = {
			accessToken: result.access_token,
			refreshToken: result.refresh_token ?? previous?.refreshToken,
			expiresAt: Date.now() + result.expires_in * 1000,
			scopes: getGrantedScopes(result, previous && (previous.scopes ?? [])),
		};
		sessionStorage.setItem(sessionKey, JSON.stringify(next));
		setSession(next);
	}

	useEffect(() => {
		const params = new URLSearchParams(window.location.search);
		const code = params.get("code");
		const authError = params.get("error");
		if (authError) {
			setError(`Spotify sign-in was not completed: ${authError}`);
			setSigningIn(false);
			window.history.replaceState({}, "", window.location.pathname);
			return;
		}
		if (!code) return;
		let cancelled = false;
		const currentGeneration = generation.current;
		void exchangeSpotifyCode(code)
			.then((result) => {
				if (cancelled || generation.current !== currentGeneration) return;
				saveSession(result);
				window.history.replaceState(null, "", libraryPath);
			})
			.catch((reason: unknown) => {
				if (cancelled || generation.current !== currentGeneration) return;
				window.history.replaceState(null, "", "/");
				setError(reason instanceof Error ? reason.message : "Spotify sign-in failed.");
			})
			.finally(() => {
				if (!cancelled && generation.current === currentGeneration) setSigningIn(false);
			});
		return () => {
			cancelled = true;
		};
	}, []);

	useEffect(() => {
		if (signingIn) return;
		if (token && window.location.pathname !== libraryPath) {
			window.history.replaceState(null, "", libraryPath);
		} else if (!session && window.location.pathname === libraryPath) {
			window.history.replaceState(null, "", "/");
		}
	}, [session, signingIn, token]);

	useEffect(() => {
		if (!session) return;
		let cancelled = false;
		const currentGeneration = generation.current;
		const active = () => !cancelled && generation.current === currentGeneration;
		const refresh = async () => {
			if (!session.refreshToken) {
				if (active()) {
					logout();
					setError("Your Spotify session expired. Please reconnect.");
				}
				return;
			}
			try {
				const result = await refreshSpotifyToken(session.refreshToken);
				if (active()) saveSession(result, session);
			} catch {
				if (active()) {
					logout();
					setError("Could not refresh your Spotify session. Please reconnect.");
				}
			}
		};
		const remaining = session.expiresAt - Date.now();
		if (remaining <= 0) {
			void refresh();
			return () => {
				cancelled = true;
			};
		}
		setToken(session.accessToken);
		void getSpotifyProfile(session.accessToken)
			.then((profile) => {
				if (active()) setUser(profile);
			})
			.catch((reason: unknown) => {
				if (!active()) return;
				if (reason instanceof SpotifyApiError && reason.status === 401) {
					void refresh();
				} else {
					setError("Could not load your Spotify profile. Please try again later.");
				}
			});
		const timer = window.setTimeout(() => void refresh(), Math.max(1000, remaining - 60_000));
		return () => {
			cancelled = true;
			window.clearTimeout(timer);
		};
	}, [session, setToken, setUser, logout]);

	function connect() {
		setError("");
		void loginWithSpotify().catch((reason: unknown) => {
			setError(reason instanceof Error ? reason.message : "Could not connect to Spotify.");
		});
	}

	const inLibrary = Boolean(token && !signingIn);
	return (
		<main id="app-main" className={`app-main min-h-screen ${inLibrary ? "app-main--library" : "overflow-hidden"}`}>
			<header
				id="site-header"
				className={`site-header mx-auto flex items-center justify-between ${inLibrary
					? "site-header--library"
					: "max-w-7xl px-6 py-7 lg:px-10"}`}>
				<a id="site-brand" className="site-brand flex items-center gap-2.5 font-semibold tracking-tight" href="/">
					<span
						id="site-brand-mark"
						className="site-brand__mark grid size-9 place-items-center rounded-xl bg-primary text-primary-foreground">
						<Music2 size={18} />
					</span>
					inquiry<span className="text-primary">.</span>
				</a>
				{inLibrary ? (
					<div
						id="profile-menu"
						className="profile-menu relative"
						onBlur={(event) => {
							if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setProfileMenuOpen(false);
						}}>
						<button
							id="profile-menu-trigger"
							type="button"
							className="profile-menu__trigger flex items-center gap-3 rounded-full text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
							aria-label={user ? `Open profile menu for ${user.display_name}` : "Open profile menu"}
							aria-expanded={profileMenuOpen}
							aria-controls="profile-menu-content"
							onClick={() => setProfileMenuOpen((open) => !open)}
							onKeyDown={(event) => {
								if (event.key === "Escape") setProfileMenuOpen(false);
							}}>
							<span
								id="profile-avatar"
								className="profile-menu__avatar grid size-10 shrink-0 place-items-center overflow-hidden rounded-full border border-white/10 bg-muted text-muted-foreground">
								{user?.images?.[0]?.url ? (
									<img
										className="profile-menu__image size-full object-cover"
										src={user.images[0].url}
										alt={`${user.display_name}'s Spotify profile`}
									/>
								) : (
									<UserRound className="profile-menu__fallback" size={19} aria-hidden="true" />
								)}
							</span>
						</button>
						<div
							id="profile-menu-content"
							className={`profile-menu__content before:absolute before:-top-2 before:left-0 before:right-0 before:h-2 before:content-[''] absolute right-0 top-full z-20 mt-2 w-52 rounded-xl border border-border bg-card p-2 shadow-xl ${profileMenuOpen ? "block" : "hidden"}`}
							aria-labelledby="profile-menu-trigger"
							onKeyDown={(event) => {
								if (event.key === "Escape") {
									setProfileMenuOpen(false);
									document.getElementById("profile-menu-trigger")?.focus();
								}
							}}>
              {user && (
                <div id="profile-menu-identity" className="profile-menu__identity border-b border-border px-3 py-2">
                  <p className="truncate text-sm font-medium">{user.display_name}</p>
                  <p className="text-xs text-muted-foreground">Connected to Spotify</p>
                </div>
              )}
              {user && (
                <a
                  id="profile-menu-open-spotify"
                  className="profile-menu__open-spotify mt-1 flex items-center justify-between rounded-lg px-3 py-2 text-xs text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  href={`https://open.spotify.com/user/${encodeURIComponent(user.id)}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  Open Spotify profile
                  <ExternalLink size={13} aria-hidden="true" />
                </a>
              )}
              <button
								id="profile-menu-logout"
                className="profile-menu__logout mt-1 flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
								type="button"
								onClick={() => {
									setProfileMenuOpen(false);
									logout();
								}}>
								Log out
							</button>
						</div>
					</div>
				) : !signingIn && !session ? (
					<Button
						id="header-connect-button"
						className="header-connect-button"
						size="sm"
						variant="outline"
						onClick={connect}>
						Connect Spotify <ArrowUpRight size={15} />
					</Button>
				) : null}
			</header>

			{token && !signingIn ? (
				<SpotifyLibrary token={token} scopes={session?.scopes ?? []} onReconnect={connect} authError={error} />
			) : signingIn || session ? (
				<p id="spotify-session-status" className="spotify-session-status mx-auto max-w-7xl px-6 py-8 text-sm text-muted-foreground"
					role="status">Connecting to Spotify…</p>
			) : (
			<section
				id="hero-section"
				className="hero-section mx-auto grid min-h-[calc(100vh-88px)] max-w-7xl items-center gap-14 px-6 pb-20 pt-12 lg:grid-cols-[1.05fr_0.95fr] lg:px-10 lg:pb-28">
				<div id="hero-copy" className="hero-copy relative z-10">
					<h1
						id="hero-title"
						className="hero-title max-w-2xl text-5xl font-semibold leading-[1.06] tracking-[-0.055em] sm:text-6xl lg:text-[4.5rem]">
						Get to know the music you <span className="text-primary">love.</span>
					</h1>
					<p
						id="hero-description"
						className="hero-description mt-6 max-w-lg text-base leading-7 text-muted-foreground sm:text-lg">
						Explore the details behind your favorite tracks, find patterns in your playlists, and make your next
						listening session yours.
					</p>
					<div id="hero-actions" className="hero-actions mt-9 flex flex-wrap items-center gap-4">
						<Button
							id="hero-connect-button"
							className="hero-connect-button"
							onClick={connect}>
							Get started with Spotify <ArrowUpRight size={17} />
						</Button>
						<span id="privacy-note" className="privacy-note text-xs text-muted-foreground">
							Your library stays yours.
						</span>
					</div>
					{!configured && (
						<p id="spotify-config-notice" className="spotify-config-notice mt-5 max-w-md text-sm text-amber-300">
							Add your Spotify client ID and redirect URI in the repository root{" "}
							<code className="rounded bg-muted px-1.5 py-0.5">.env</code> to enable sign-in.
						</p>
					)}
					{error && (
						<p
							id="spotify-error-message"
							role="alert"
							className="spotify-error-message mt-4 max-w-md text-sm text-rose-400">
							{error}
						</p>
					)}
				</div>

				<div id="feature-preview" className="feature-preview relative mx-auto w-full max-w-lg">
					<div
						id="feature-preview-glow"
						className="feature-preview__glow absolute -inset-10 rounded-full bg-primary/10 blur-3xl"
					/>
					<div
						id="feature-preview-card"
						className="feature-preview__card relative rotate-1 rounded-[2rem] border border-white/10 bg-gradient-to-br from-zinc-800/90 to-zinc-950 p-6 shadow-2xl sm:p-8">
						<div id="feature-preview-header" className="feature-preview__header flex items-center justify-between">
							<div id="feature-preview-heading">
								<p id="feature-preview-eyebrow" className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
									Your listening
								</p>
								<h2 id="feature-preview-title" className="mt-1 text-lg font-semibold">
									A little more in tune
								</h2>
							</div>
							<span
								id="feature-preview-icon"
								className="feature-preview__icon grid size-10 place-items-center rounded-full bg-primary/10 text-primary">
								<Disc3 size={20} />
							</span>
						</div>
						<div
							id="track-discovery-preview"
							className="track-discovery-preview mt-8 rounded-2xl border border-white/5 bg-black/30 p-5">
							<div
								id="track-discovery-heading"
								className="track-discovery-preview__heading flex items-center justify-between text-sm">
								<span className="track-discovery-preview__label text-muted-foreground">Track discovery</span>
								<Search className="track-discovery-preview__icon text-primary" size={16} />
							</div>
							<div id="track-discovery-list" className="track-discovery-preview__list mt-5 space-y-3">
								{["Energy & mood", "Your listening patterns", "Playlist insights"].map((item, index) => (
									<div
										key={item}
										id={`track-insight-${index + 1}`}
										className="track-discovery-preview__item flex items-center gap-3 rounded-xl bg-white/[0.04] p-3.5">
										<span className="track-discovery-preview__number grid size-9 place-items-center rounded-lg bg-primary/10 text-xs font-semibold text-primary">
											0{index + 1}
										</span>
										<span className="track-discovery-preview__name text-sm font-medium">{item}</span>
										<ArrowUpRight className="track-discovery-preview__action ml-auto text-zinc-600" size={15} />
									</div>
								))}
							</div>
						</div>
						<div id="listening-bars" className="listening-bars mt-5 flex items-end gap-1.5" aria-hidden="true">
							{[
								24, 42, 30, 63, 45, 80, 55, 36, 68, 48, 86, 58, 32, 72, 47, 61, 38, 78, 50, 29, 66, 43, 56, 34, 73, 44,
								62, 39, 83, 51, 28, 67,
							].map((height, index) => (
								<span
									key={index}
									className="listening-bars__bar flex-1 rounded-full bg-primary/70"
									style={{ height }}
								/>
							))}
						</div>
					</div>
					<p
						id="feature-preview-caption"
						className="feature-preview__caption mt-5 text-center text-xs text-muted-foreground">
						Made for the music you keep coming back to.
					</p>
				</div>
			</section>
			)}
		</main>
	);
}
