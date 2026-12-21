# Travelogue

A mobile-first trip-planning app. Plan your itinerary, stamp activities as you do them, and keep finished trips as booklets.

Travelogue is an installable PWA: it works offline, runs on phone and desktop with the same behavior, and keeps your data on your device. Cloud sync across your own devices is optional.

## How it works

1. **Ideas.** Collect places and things you might want to do in the Planner's idea drawer.
2. **Activities.** Drag ideas onto the days of a trip to turn them into a plan.
3. **Stamps.** On the trip, stamp each activity as done.
4. **Booklets.** Conclude the trip to turn it into a booklet you can look back on.

Each trip has three tabs: **Today**, **Planner** and **Stamps**. Switch between them with the dock or by swiping.

## Features

- Trip wheel with colored trips, plus trip colors you mix yourself
- Day-by-day planner with drag and drop, and an ideas tray
- Today view with to-dos for packing, tickets and other preparation
- Stamps for finished activities, and booklets for finished trips
- Backup and import of your data
- Optional cross-device sync with Supabase, with private to-dos that stay off a shared trip unless you share them
- Light motion and haptics, with full support for reduced motion
- Accessibility built in: semantic controls, keyboard support, 44px touch targets, labels and contrast

## Tech stack

Vue 3 (`<script setup lang="ts">`), Vite, Tailwind CSS v4, Pinia, vue-router (hash mode), vue-i18n, Phosphor icons, vite-plugin-pwa, Vitest and Playwright.

## Getting started

You need Node.js and npm.

```bash
npm install
```

```bash
npm run dev
```

### Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` | Typecheck and build into `dist/` |
| `npm run preview` | Serve the production build |
| `npm run typecheck` | Run `vue-tsc` only |
| `npm test` | Run unit tests (Vitest) |
| `npm run test:e2e` | Build, serve and run Playwright on desktop and several phone profiles |

To run the e2e tests against a running dev server:

```bash
BASE_URL=http://localhost:5173 npx playwright test
```

## Cloud sync (optional)

Without configuration, Travelogue runs fully offline and stores everything in the browser. To turn on sync:

1. Create a Supabase project and run [`supabase/schema.sql`](supabase/schema.sql).
2. Copy `.env.example` to `.env.local` and fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.

The anon key is public by design and limited by row-level security. Never use a `service_role` key.

## Deployment

The build uses a relative base, so it works on GitHub Pages under any sub-path. The workflow in [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) builds and publishes on every push to `main`.

1. In the repository, go to Settings → Pages and set Source to **GitHub Actions**.
2. To enable sync in the deployed site, add the repository variables `SUPABASE_URL` and `SUPABASE_ANON_KEY`.

## Project layout

```
src/
  views/        screens (settings/, onboarding/)
  components/   ui/, trip/, settings/
  stores/       Pinia stores: trips, settings, toast
  composables/  shared behavior (gestures, dock, keyboard)
  services/     backend (in-browser mock, or Supabase)
  utils/        dates, storage, backup, sync merge rules
  i18n/en/      English strings, one file per area
tests/          unit and e2e tests
supabase/       database schema
```

More notes for contributors are in [`CLAUDE.md`](CLAUDE.md).

## License

No license has been chosen yet. All rights reserved until one is added.
