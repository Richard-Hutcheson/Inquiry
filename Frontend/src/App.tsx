import { useEffect, useState } from "react";
import { useAtom } from "jotai";
import { ArrowUpRight, Disc3, Music2, Search, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { exchangeSpotifyCode, getSpotifyProfile, isSpotifyConfigured, loginWithSpotify } from "@/lib/spotify";
import { spotifyTokenAtom, spotifyUserAtom } from "@/state/spotify";

export default function App() {
  const [token, setToken] = useAtom(spotifyTokenAtom);
  const [user, setUser] = useAtom(spotifyUserAtom);
  const [error, setError] = useState("");
  const configured = isSpotifyConfigured();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get("code");
    const authError = params.get("error");
    if (authError) {
      setError(`Spotify sign-in was not completed: ${authError}`);
      window.history.replaceState({}, "", window.location.pathname);
      return;
    }
    if (!code) return;
    let cancelled = false;
    void exchangeSpotifyCode(code)
      .then(async (result) => {
        if (cancelled) return;
        setToken(result.access_token);
        setUser(await getSpotifyProfile(result.access_token));
        window.history.replaceState({}, "", window.location.pathname);
      })
      .catch((reason: unknown) => {
        if (!cancelled) setError(reason instanceof Error ? reason.message : "Spotify sign-in failed.");
      });
    return () => {
      cancelled = true;
    };
  }, [setToken, setUser]);

  return (
    <main className="min-h-screen overflow-hidden">
      <header className="mx-auto flex max-w-7xl items-center justify-between px-6 py-7 lg:px-10">
        <a className="flex items-center gap-2.5 font-semibold tracking-tight" href="/">
          <span className="grid size-9 place-items-center rounded-xl bg-primary text-primary-foreground"><Music2 size={18} /></span>
          inquiry<span className="text-primary">.</span>
        </a>
        {user ? (
          <span className="text-sm text-muted-foreground">Connected as <strong className="text-foreground">{user.display_name}</strong></span>
        ) : (
          <Button size="sm" variant="outline" onClick={() => void loginWithSpotify().catch((reason: Error) => setError(reason.message))}>
            Connect Spotify <ArrowUpRight size={15} />
          </Button>
        )}
      </header>

      <section className="mx-auto grid min-h-[calc(100vh-88px)] max-w-7xl items-center gap-14 px-6 pb-20 pt-12 lg:grid-cols-[1.05fr_0.95fr] lg:px-10 lg:pb-28">
        <div className="relative z-10">
          <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-border bg-card px-3.5 py-2 text-xs text-muted-foreground">
            <Sparkles size={14} className="text-primary" /> Your music, understood
          </div>
          <h1 className="max-w-2xl text-5xl font-semibold leading-[1.06] tracking-[-0.055em] sm:text-6xl lg:text-[4.5rem]">
            Get to know the music you <span className="text-primary">love.</span>
          </h1>
          <p className="mt-6 max-w-lg text-base leading-7 text-muted-foreground sm:text-lg">
            Explore the details behind your favorite tracks, find patterns in your playlists, and make your next listening session yours.
          </p>
          <div className="mt-9 flex flex-wrap items-center gap-4">
            <Button onClick={() => void loginWithSpotify().catch((reason: Error) => setError(reason.message))}>
              {user ? "Connected to Spotify" : "Get started with Spotify"} <ArrowUpRight size={17} />
            </Button>
            <span className="text-xs text-muted-foreground">Your library stays yours.</span>
          </div>
          {!configured && <p className="mt-5 max-w-md text-sm text-amber-300">Add your Spotify client ID and redirect URI in the repository root <code className="rounded bg-muted px-1.5 py-0.5">.env</code> to enable sign-in.</p>}
          {error && <p role="alert" className="mt-4 max-w-md text-sm text-rose-400">{error}</p>}
          {token && <p className="mt-3 text-xs text-primary">Spotify access token received for this session.</p>}
        </div>

        <div className="relative mx-auto w-full max-w-lg">
          <div className="absolute -inset-10 rounded-full bg-primary/10 blur-3xl" />
          <div className="relative rotate-1 rounded-[2rem] border border-white/10 bg-gradient-to-br from-zinc-800/90 to-zinc-950 p-6 shadow-2xl sm:p-8">
            <div className="flex items-center justify-between">
              <div><p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Your listening</p><h2 className="mt-1 text-lg font-semibold">A little more in tune</h2></div>
              <span className="grid size-10 place-items-center rounded-full bg-primary/10 text-primary"><Disc3 size={20} /></span>
            </div>
            <div className="mt-8 rounded-2xl border border-white/5 bg-black/30 p-5">
              <div className="flex items-center justify-between text-sm"><span className="text-muted-foreground">Track discovery</span><Search size={16} className="text-primary" /></div>
              <div className="mt-5 space-y-3">
                {["Energy & mood", "Your listening patterns", "Playlist insights"].map((item, index) => (
                  <div key={item} className="flex items-center gap-3 rounded-xl bg-white/[0.04] p-3.5">
                    <span className="grid size-9 place-items-center rounded-lg bg-primary/10 text-xs font-semibold text-primary">0{index + 1}</span>
                    <span className="text-sm font-medium">{item}</span>
                    <ArrowUpRight size={15} className="ml-auto text-zinc-600" />
                  </div>
                ))}
              </div>
            </div>
            <div className="mt-5 flex items-end gap-1.5" aria-hidden="true">
              {[24, 42, 30, 63, 45, 80, 55, 36, 68, 48, 86, 58, 32, 72, 47, 61, 38, 78, 50, 29, 66, 43, 56, 34, 73, 44, 62, 39, 83, 51, 28, 67].map((height, index) => (
                <span key={index} className="flex-1 rounded-full bg-primary/70" style={{ height }} />
              ))}
            </div>
          </div>
          <p className="mt-5 text-center text-xs text-muted-foreground">Made for the music you keep coming back to.</p>
        </div>
      </section>
    </main>
  );
}
