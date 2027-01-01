# Travelogue: notes for Claude Code

Mobile-first trip-planning PWA: plan itineraries, stamp activities as done, keep trips as booklets.
Rebuilt from scratch (Dec 2026) from the Figma file `hbNVSMpkYkGaVmNfZp5ZMk` ("Travelogue"). The old plain-JS app is gone
(only in git history). No backend yet: `src/services/backend.ts` is an in-browser mock with failure modes.

## Stack
Vue 3 `<script setup lang="ts">`, Vite, Tailwind CSS v4 (tokens in `src/style.css` `@theme`), Pinia, vue-router (hash mode, works on
GitHub Pages under any sub-path), vue-i18n (English only for now, strings per area in `src/i18n/en/`), Phosphor icons
(`@phosphor-icons/vue`), vite-plugin-pwa, Vitest (unit), Playwright (e2e).

## Commands
    npm run dev           # dev server
    npm run build         # typecheck + production build into dist/ (relative base)
    npm test              # vitest unit tests
    npm run test:e2e      # builds, serves `vite preview` and runs Playwright on desktop + several phone profiles
    BASE_URL=http://localhost:5173 npx playwright test   # against a running dev server

## Layout
- `src/views/` screens (settings in `views/settings/`, onboarding in `views/onboarding/`); `src/components/{ui,trip,settings}/`
- `src/stores/` trips, settings, toast (state is persisted to localStorage; keys in `src/utils/storage.ts`)
- `src/router.ts` routes + onboarding guard; `src/types.ts` data model; `src/utils/` dates, ids, storage, backup
- Figma tokens -> Tailwind theme colors (`bg card ink muted line stamp accent danger trip-1..8`).

## Rules (from the designer)
- Never call something fixed without proof: reproduce first, show the new test fails on the old code and passes on the new.
- Fix root causes; no unrequested refactors/redesigns of working features.
- Accessibility (semantic controls, keyboard, focus, contrast, labels, reduced motion), comfortable touch targets, concluding a trip
  must be easy to find but hard to trigger by accident. Same behavior on mobile and desktop. No demo/example content.
- Never lose user data; detect full storage, never report false success. Don't filter import files by name/extension too strictly.
- Messages can hide behind an open dialog (toasts are teleported above sheets, z-[100]).
- iOS Safari: share/download must be triggered synchronously on tap. Inputs >=16px so iOS doesn't zoom.
- Deployment: the designer uploads the built site to GitHub Pages by hand; icons live in `icons/`.

## Motion & gestures (added Dec 2026)
- Motion tokens live in `src/style.css` `@theme` (`ease-spring`, `ease-emphasized*`, M3 Expressive-style). Use `.press` on tappable surfaces; never hard-code curves.
- Reduced motion (OS or in-app toggle) must still work: the wheel jumps instead of springing, CSS animations are neutralised globally. `haptic()` (src/utils/haptics.ts) is a no-op there.
- Swipe-to-dismiss for sheets/drawers/toasts: `useSwipeDismiss` (window listeners, not pointer capture, so taps inside the grab zone still work). A CSS animation with a `transform` fill must not outlive its animation (`BottomSheet` drops `.sheet-in` on `animationend`).
- Trip wheel: continuous float position, physics in `src/utils/wheelPhysics.ts` (unit tested), DOM written in rAF. Keep the wheel `isolate` so card z-indexes cannot paint above modals.
- Tabs (Today/Planner/Stamps) switch by horizontal swipe (touch only, in `TripLayout`).
- `tests/e2e/touch-targets.spec.ts` enforces >=44px targets at 375px; `gestures.spec.ts` covers swipe/close gestures (CDP touch needs Chromium).

## Hosting & sync (added Dec 2026)
- GitHub Pages deploy: `.github/workflows/deploy.yml` builds and publishes on push to `main` (Settings -> Pages -> Source: GitHub Actions).
- Cross-device sync: Supabase (Auth + one table, `supabase/schema.sql`). Built in only when repo variables `SUPABASE_URL` and `SUPABASE_ANON_KEY` exist (`VITE_*` locally in `.env.local`); otherwise the old mock + local-only behavior stays.
- Merge rules live in `src/utils/syncMerge.ts` (per-trip newest edit wins, delete tombstones, pool is last-write-wins). Trips carry `updatedAt`, stamped in the trips store. `selectedId` is per device.

## State layers, ripple, hover (added Dec 2026)
- `.state` (veil on hover 8% / focus 10% / press 12% in the content color + ripple from the touch point) and `.press` (= `.state` + spring scale-down) live in `style.css`; the veil is a `background-image`, so an inline `background:` shorthand hides it (use `background-color`). `utils/ripple.ts` (installed in `main.ts`) animates `--rr`/`--ripple-o` with WAAPI, off under reduced motion.
- Hover motion is pointer-only (`@media (hover: hover)`): selected-chip grow, `.nudge-icon` + `.nudge` + `.nudge-back/-next/-up/-scale/-turn/-spin`. Switch thumbs (`.switch-thumb`) grow while pressed.
- Rule (the designer): icons never scale up on hover. Icon hover motion is translate or rotate only.

## Dock, to-dos, colors (added Dec 2026)
- The bottom dock is one pill, no round button. Shortcut: hold the tab you are on and swipe up (or press Up while it has focus): Today = add activity, Planner = idea drawer, Stamps = conclude trip. Each tab registers its handler with `useTripNavAction`.
- The dock hides while the keyboard is up (`useKeyboardOpen`: visual viewport shrink, or a focused text field on touch devices) and while any sheet/drawer/activity-drag is open: components call `useHideDock(openRef)` (`composables/useDockHidden.ts`).
- Dragging an activity in the Planner shows an ideas tray (`data-drop-ideas`) in the dock's place; the edit-activity sheet has a "Move back to ideas" button (not for stamped ones).
- To-dos sync between your own devices (personal cloud copy). On a trip shared with the travel partner they stay private unless `Trip.todosShared` is on: `trips.outbound` strips them for the partner channel, and your devices get them through `privateTodos` in the snapshot (per trip, newest `todosUpdatedAt` wins). Cloud copies from older versions lack `todosSynced` and never wipe local to-dos. Private to-do edits do not stamp the trip's `updatedAt`.
- Trip colors: no presets are offered. Swatches are `settings.customColors`; Done in the mixer and saving a trip both remember the color. `TRIP_COLORS` still backs `colorIndex`, the brand color and avatars.
- Booklets carry a `BetaBadge`.
- e2e: `tests/helpers/dock.ts` (open ideas chip, dock shortcut by key/gesture), `tests/helpers/color.ts` (mix a color). `playwright.config` reuses a server on :4173, so make sure `dist/` is fresh (`npm run build`) when one is already running.

## Layouts: mobile / tablet / desktop (added Dec 2026)
- `settings.state.layoutMode` (`auto | mobile | tablet | desktop`, per device, NOT synced) is chosen in Settings -> Layout (row under Accessibility). `useLayout()` (`composables/useLayout.ts`) resolves it; Auto uses `detectLayout` in `utils/layout.ts` (touch device with short side < 600 = phone; < 700px = phone; mouse + >= 1024px = desktop; the rest = tablet, so an iPad turned sideways stays a tablet).
- App.vue writes `<html data-layout>`. CSS uses the `mobile:` `tablet:` `desktop:` `roomy:` variants from `style.css` (NOT `lg:`), so a forced layout works at any window size. Never use width media queries for layout decisions.
- Desktop = `DesktopShell` (sidebar with trips, settings column inside Settings) + `DesktopTopBar` per screen (title, Today/Planner/Stamps tabs on trips, no dock, no back button except one level down in settings). Screens learn they are in the shell with `useInShell()`. Intro/join screens (`meta.public`) stay a single column.
- Tablet has no Figma frames: it is the phone layout in a 760px column (dock stays 480px). Desktop frames: Figma nodes `321:5663` (main) and `343:4967` (settings).
- No drawers on desktop: `BottomSheet` renders as a centered modal dialog with a close button (no grab handle, no swipe, scale-in) when the layout is `desktop`; phone and tablet keep the bottom sheet. The Planner's ideas drawer is the permanent `IdeasPanel` there. `tests/e2e/desktop-dialogs.spec.ts` covers it.
- e2e: Auto-detection specs run with a mouse (desktop projects); forced-layout specs run everywhere. Specs that test phone-only UI (dock, drawers) must run on a phone or pin `layoutMode: 'mobile'` / a narrow window (`tests/helpers/viewport.ts`).

## Profile picture (added Dec 2026)
- `settings.state.profile.avatar = { image: string | null }`: a 256x256 JPEG data URL (<= `AVATAR_MAX_CHARS`), no icons or colors any more; without a photo `ProfileAvatar` shows the first letter of the name. Old `{glyph,color}` values parse to "no photo".
- Choosing: `AvatarSheet` -> pick a file (any file that decodes as an image) -> move/zoom in a 256px window (drag, pinch, wheel, slider, arrow keys) -> `openPhoto().render()`. Crop math is in `utils/avatarCrop.ts` (unit tested).
- It syncs between your devices as the synced setting `avatar`, and goes to the partner through the `profile_pictures` table + `set_my_picture` / `get_partner` in `supabase/schema.sql` (re-run the file after updating; without it the picture still syncs between your own devices). `sync.ts pushPicture` is best effort and remembers what it sent in `sync.picturePushed` (fingerprint, not a copy).

## Desktop shortcuts & microinteractions (added Dec 2026)
- Single-key shortcuts, desktop shell only (`useShortcuts` in `composables/useShortcuts.ts`, registered in `DesktopShell`): `1 2 3` tabs, `[ ]` previous/next trip, `H` all trips, `,` settings, `N` new, `?` list (`ShortcutsDialog`). Ignored with modifiers, while typing, or while any `[aria-modal]` dialog is open.
- `N` is whatever the visible screen registers with `useShortcutAction` (Home = add trip, Today = add activity, Planner = ideas). Stamps registers nothing: concluding a trip must stay deliberate.
- Motion classes in `style.css`: `.lift` (hover rise, pointer devices), `.nudge-icon` + `.nudge-scale/-turn/-spin`, `.tab-indicator`, `.dialog-in`, `.keycap`. `tests/e2e/shortcuts.spec.ts` covers it.

## Branches & releases (added Dec 2026)
- `main` is live: every push to it deploys to GitHub Pages (`deploy.yml`). Never commit or push to `main` directly.
- Work happens on `dev` (or a short-lived `feature/...` branch off `dev` for bigger changes). Pushing `dev` deploys nothing; `ci.yml` runs unit tests, build and e2e on it.
- Release = pull request `dev` -> `main`, merged by the designer once CI is green. Do not merge it yourself.
- Dev environment: `npm run dev` (add `-- --host` to open it from a phone on the same Wi-Fi; a LAN address is not a secure context, so no service worker). `npm run build && npm run preview` serves the production build.
- Keep dev data away from real trips: leave the `VITE_SUPABASE_*` keys out of `.env.local` (local-only mock mode) or point them at a separate Supabase project with `supabase/schema.sql` applied.

## Desktop wheels (added Dec 2026)
- Home (desktop shell): the trips are a coverflow, `TripCoverflow` + `TripCover` (replaces the ticket grid). Covers are real links; the middle one opens the trip, a click on a side cover turns it to the middle, Tab brings the focused cover forward. Scroll/trackpad, drag, arrows, Home/End and the two buttons turn it. It selects the trip like the phone wheel (`trips.select`).
- Today and Planner (desktop shell): `DayDial` above the day, days on a half ring (v-model = the ISO date). Today shows the chosen day (`picked`, falls back to the focus day); on the Planner it drives `selected` next to the day chips, which stay because they are the drop targets for dragging.
- Both use `useWheelMotion` (drag, fling, wheel, spring; renders in rAF) and the pure tables `coverVisual` / `dialVisual` in `utils/wheelPhysics.ts` (unit tested). Letting go after holding still must not fling. Covers stay opaque nearby (see-through covers show the ones behind).
- e2e: `tests/e2e/desktop-wheels.spec.ts` (mouse projects).

## Planner dial everywhere, to-do edit, You card (added Dec 2026)
- Planner: `DayDial` is the day picker on every layout (the old day chips are gone). Its days carry `data-drop-date`, so dragging works; hovering another day for 0.5s while dragging turns the dial to it. Phones keep the Ideas chip beside the dial (drawer toggle + drop spot); the dial's prev/next buttons are hidden on phones (swipe or arrow keys instead).
- Editing a to-do: white card with an even inset ring + save button (`TodoItem`). The global `:focus-visible` outline beats Tailwind's `outline-none`, so use an inline `style="outline: none"` where a field draws its own ring.
- The You passport card has three pages: map, what you do, your travels (the bookshelf is gone). The phone Home has no "Continue" banner.

## Days screen: one quest log, no modes (EXPERIMENT)
Supersedes every earlier note about separate Today / Planner tabs, `1 2 3`, per-tab dock shortcuts and an Edit/Done button.
- Two trip tabs: **Days** and **Stamps**. `/trip/:id/planner` redirects to `days`. Stamping stays in Stamps only.
- `views/DaysView.vue` is one screen on every layout: Morning / Afternoon / Evening, each self-contained: a thread (`QuestItem`) joins activities only within one part of the day, only the next activity marked "Next". Tap a line to edit; its sheet has "Move" (then tap where it should go); hold or mouse-drag to pick it up; "+" on a part of the day opens `SlotSheet`. A line just added or moved glows briefly (`.quest-landed`).
- Ideas tray: the pocket beside the plan. Opened by the chip, the dock shortcut, desktop `N` or `?ideas=1`; `IdeasDrawer` (phone, tablet) / `IdeasPanel` (desktop). It must not hide the day: small, light (paper, not dark), taps outside do not close it, the day scrolls up clear of it. Tap an idea = pick it up, then "Put here" sits where "+" was on each part (no layout shift); "Details" opens the idea sheet. While anything is dragged the tray sinks to its top line, which is also the "keep as idea" drop spot (the separate bottom tray shows only when the ideas are closed). Test: `tests/e2e/ideas-tray.spec.ts`.
- Trip row: `SlimTripRow` (ticket + accommodation) on phone and tablet, `TripCover` + accommodation link in the desktop rail. Wide layouts keep the day in the main column, trip and to-dos beside it.
- e2e: `tests/e2e/quest-log.spec.ts` (phone, tablet, desktop), `days.spec.ts`, `days-desktop.spec.ts`.

## Live data safety (the designer, Dec 2026)
- Real users' data (trips, activities, stamps, booklets, to-dos, pool ideas, settings, profile picture) lives in localStorage keys `travelogue-v2-*` and in the cloud copy. It must survive every change, including big rewrites.
- Never rename or re-version a storage key, change the persisted shape (`Persisted` in `stores/trips.ts`, settings, backup format), or alter sync/merge rules without (1) a migration that reads the old shape and keeps every field, (2) a unit test with an old-shape fixture, and (3) a visible warning to the designer in the reply BEFORE doing it: "DATA-LOSS RISK: ...".
- Also warn about: removing/renaming a field on `Trip`/`Activity`/booklet types, deleting a view or component that holds the only UI to some data, changing the Supabase schema, changing `syncMerge` winner rules, and any code that overwrites storage after a failed or empty load.
- Known risk (not fixed): `loadJSON` returns the fallback on unparsable JSON and the trips watcher then saves the empty state over the unreadable original. Keep a copy of the raw value before overwriting if you touch this.
- The test sandbox (below) only uses `-demo` suffixed keys; keep it that way and never let it read, write or delete live keys.
- Before any release PR (`dev` -> `main`), say explicitly whether the diff touches persisted data or sync, and what protects existing data.

## Guest & registering later (added Dec 2026)
- Guest = onboarded with `settings.state.account === null` (onboarding's "Continue as guest" button; everything stays on the device, sync/partner/delete screens are hidden and guarded by `meta.account`).
- Guests register from inside the app: `/settings/account` (`CreateAccountView`, `meta.guest`, sent back to You when already registered). Entry points: the You page's not-backed-up card (`data-testid="create-account"`), a "Create account" row in the settings menu, and the invite-link screen. It uses `backend.connect` (sign-in doubles as registration); local trips are kept and merged by the first sync, never replaced. The password is never stored.

## Developer mode & test sandbox (Dec 2026)
- Hidden: tap the version in Settings -> About 7 times (`utils/devUnlock.ts`, silent until the 4th tap, then a countdown toast). It sets `travelogue-v2-debug` (per device) and adds Settings -> Developer options (`views/settings/DeveloperView.vue`, route `/settings/developer`); "Hide developer options" turns it off again. There is no visible toggle.
- Sandbox = the old demo, same isolation: `utils/mode.ts` (`isSandbox`, `sandboxKind`, `enterSandbox('sample'|'empty')`, `leaveSandbox`, `resetSandbox`). Storage keys keep the `-demo` suffix and `travelogue-v2-mode` is `demo` (sample trips) or `demo-empty` (blank, to try onboarding/empty states). Cloud, session and reminders are off. `SandboxBadge` shows on every screen with a one-tap exit.
- An empty sandbox is never seeded, not even by the dev server's mock data.
- e2e: `tests/e2e/developer-mode.spec.ts`. `playwright.config` reuses whatever is on :4173, which can be another worktree's server: use `BASE_URL` with your own `vite preview` port.

## Days drag, Stamps list, drawer colors (experiment)
- While anything is dragged the day's thread fades out and each part of the day is its own block (`.quest-dragging` / `.quest-zone` in `style.css`, paint only).
- Stamps is one list of all days in date order: stamped tickets stay on their day (tap again to take the stamp off, toast Undo). No "Earlier days" or "Stamped (n)" sections, no slide-away / inline Undo bar. Later days are grayed; today is scrolled into view if it would start out of sight.
- The ideas drawer (tray, desktop panel, and the closed-state "Move to ideas" bar) is dark: `bg-ink` tray, `bg-accent` idea well, `bg-bg` cards; theme colors only.
- Drag blocks share one anatomy: period icon in the time column, name, the time the drop would set (`dragTime`) on the right; outlines only (no white fill): a `line` ring at rest, a faint ink tint + ink ring when over. Empty parts are at least 72px.
- Stamps: `StampMark` is an inked passport stamp (clover, place, "Been there", day + month; a tick for undated trips). Impact motion (`stamp-slam`, `stamp-jolt`, `stamp-splat` in `style.css`) runs only while a ticket's phase is not idle, so never with reduced motion or for old stamps.

## Linked partners share everything (added Dec 2026)
- While linked, `syncShared` (services/sync.ts) shares every trip and booklet of both people. Insert first, then `trips.markShared` (never mark a trip shared before the server has it: it leaves the personal copy). `markShared` is not an edit: its delete marker carries the trip's own time.
- A `shared_trips` row with `deleted = true` means "switched off or deleted": never auto-shared again. The per-trip switch is the opt-out. To-dos stay private unless `todosShared`.
- The cloud-copy download (`fetchCloudCopy`) includes shared trips.

## Prices (Jan 2027)
- `Activity` / `Idea` carry optional `price` + `currency` (ISO 4217), both or neither (`priceFields`). Currency defaults from the destination text (`utils/money.ts`; every name in `utils/places.ts` must resolve, a unit test checks it), can be changed per activity, and is stored with the price.
- Anything that copies an activity into an idea or back (moves, undo, conclude, backup) must carry them.

## Happening now (Jan 2027)
- Home pins the trip being travelled today (`liveTrip` in `utils/planner.ts`) above the others (`HappeningNow` -> `NowTicket`); the wheel/coverflow then shows only the other trips (`TripWheel compact`). Inside a trip the ticket is the ordinary one (the designer chose Home only).
- With something left today the pinned ticket grows a second line (`NextUp`: countdown only, name, Directions) on one continuous stub with `.punched` notches. Otherwise it is the plain slim ticket.
- An activity stays "next" (Home ticket and the Days list) until 15 minutes after its start (`NEXT_HOLD_MINUTES`).
- `utils/directions.ts`: the activity's link only if it is a map link, else a Google Maps search for "title, destination".
- While a trip is running the app opens on Home, even with "Reopen where I left off" on (`router.ts`).
- e2e: `tests/e2e/happening-now.spec.ts`. Specs that need a running trip in the wheel must expect it pinned instead.

## Activity photos (Jan 2027)
- Any number per activity, both partners. Each photo is its own record: IndexedDB `travelogue-v2-photos` (`utils/photoDb.ts`, `stores/photos.ts`) and table `activity_photos` (`services/photoSync.ts`). Not in localStorage and not inside `Trip`, so trip merge rules never drop a picture. Never move them into the trip.
- Merge: union per photo id, a delete wins (row kept, picture emptied). Wipe only forgets locally (`forget`), so the partner keeps theirs.
- Pictures hang on the activity id: moving to ideas / pool and back, and undoing a delete, must keep the id (`addActivity` / `addIdea` take one).
- Concluding keeps unstamped activities that have pictures (`keptInBooklet(a, hasPhotos)`).
- `Activity.photo` (older single photo) is still shown and never migrated. Backups carry `photos` (optional); import only adds.
- The server needs `supabase/schema.sql` re-run; without the table the sheet says photos stay on the device.
