import { atom } from "jotai";
import type { SpotifyUser } from "@/lib/spotify";

export const spotifyTokenAtom = atom<string | null>(null);
export const spotifyUserAtom = atom<SpotifyUser | null>(null);
