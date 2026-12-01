# Inquiry Frontend

React + TypeScript frontend built with Vite, Tailwind CSS, shadcn/ui, and Jotai.

## Getting started

1. Copy the repository-root `.env.example` to `.env` and set your Spotify client ID and redirect URI.
2. Install dependencies with `npm install`.
3. Start the development server with `npm run dev`.

The Spotify integration uses Authorization Code with PKCE. Register the redirect
URI in the Spotify Developer Dashboard. Client secrets must never be placed in
this frontend; the PKCE flow does not require one.

## Useful commands

- `npm run dev` — start Vite
- `npm run build` — type-check and build for production
- `npm run lint` — run ESLint

## UI components

shadcn/ui is configured in `components.json`. Add components with, for example,
`npx shadcn@latest add button`. Shared components live in `src/components/ui`.
