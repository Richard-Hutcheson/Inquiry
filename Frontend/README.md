# Inquiry Frontend

React + TypeScript frontend built with Vite, Tailwind CSS, shadcn/ui, and Jotai.

## Getting started

1. Copy the repository-root `.env.example` to `.env` and set your Spotify client ID and redirect URI.
2. Install dependencies with `npm install`.
3. Start the development server with `npm run dev`.

The Spotify integration uses Authorization Code with PKCE. Register the redirect
URI in the Spotify Developer Dashboard. Client secrets must never be placed in
this frontend; the PKCE flow does not require one.

## Spotify library

After sign-in, Inquiry opens `/library`. If hosting the production build, serve
`index.html` for `/library` and for the registered callback path.

Browse Liked Songs and playlists, search within the selected collection, and
select a track to inspect its metadata. Sessions created before library and
playback access was added can use **Reconnect Spotify** to grant those permissions.

Browser playback requires a Spotify Premium account and a browser compatible
with Spotify's Web Playback SDK. Spotify may hide the contents of playlists you
follow but don't own or collaborate on. Musical stats such as tempo, key, and
energy come from [ReccoBeats](https://reccobeats.com/docs/apis/get-audio-features).
No additional credentials are needed. Stats are available for tracks that
ReccoBeats has analyzed.

## Useful commands

- `npm run dev` — start Vite
- `npm run build` — type-check and build for production
- `npm run lint` — run ESLint

## UI components

shadcn/ui is configured in `components.json`. Add components with, for example,
`npx shadcn@latest add button`. Shared components live in `src/components/ui`.
