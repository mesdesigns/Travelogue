import { APP_VERSION } from './appInfo'

/** One release in "What's new". Newest first. Add an entry here (and bump APP_VERSION + package.json) when you ship. */
export interface ChangelogEntry {
  version: string
  /** ISO date (YYYY-MM-DD). */
  date: string
  changes: string[]
}

export const CHANGELOG: ChangelogEntry[] = [
  {
    version: '0.3.0',
    date: '2026-12-21',
    changes: [
      'Desktop and tablet layouts. On a computer you get a trip sidebar, a top bar with Today, Planner and Stamps, and a side panel next to the day. Choose Auto, Mobile, Tablet or Desktop in Settings → Layout (per device).',
      'Desktop: Home shows your trips as a coverflow. Scroll, drag, use the arrow keys or the two buttons to turn it.',
      'Desktop: sheets open as centered dialogs with a close button, and single-key shortcuts get you around (press ? to see them all).',
      'Planner: pick the day on an arching dial, on every device. Drag an activity onto a day, or hold it over another day for half a second and the dial turns to it. Today has a dial on desktop.',
      'Home: press and hold a trip for a quick look at its next activity, accommodation link and progress. The Continue banner is gone.',
      'Profile picture: choose your own photo, then move and zoom to crop it. It syncs across your devices and reaches your travel partner. The animal icons are gone.',
      'The You page is a swipeable passport card: your travel map, what you do and your travels.',
      'Trips can now be created without dates, and can carry an accommodation link. Today tells you when a trip has no date yet.',
      'Reminders arrive as system notifications, and iOS devices get haptic feedback.',
      'Buttons and cards respond to hover, focus and press with a soft tint, and taps ripple from where you touched.',
      'Drag and drop looks calmer, with dotted frames and softer drop zones.',
      'Editing a to-do has a clearer state, and the umbrella logo shows on Home and the sign-in screen.',
      'Removed the Region & units, Currency and 24-hour settings.',
    ],
  },
  {
    version: '0.2.0',
    date: '2026-12-18',
    changes: [
      'To-dos now stay on your device. Switch on “Share to-dos” in a trip to sync them.',
      'Hold the tab you are on and swipe up: add an activity (Today), open the idea drawer (Planner) or conclude the trip (Stamps). The round button is gone.',
      'The dock steps aside while the keyboard or a drawer is open.',
      'Turn an activity back into an idea: drag it onto the ideas tray in the Planner, or use the new button when editing it.',
      'Trip colors are yours: mix one and it becomes a swatch for next time.',
      'Booklets are marked as beta.',
    ],
  },
  {
    version: '0.1.0',
    date: '2026-12-17',
    changes: [
      'Plan trips day by day, keep ideas in the idea drawer and stamp what you have done.',
      'Conclude a trip into a booklet, and restore it later if you need to.',
      'Sign in to sync your trips, profile and settings across devices.',
      'Invite a travel partner and share trips with them.',
      'Animal profile pictures and a travel map of the places you have been.',
      'Custom trip colors, swipe gestures and smoother motion, with a reduce-motion option.',
      'Works offline and can be installed on your home screen.',
    ],
  },
]

/** Entries are newest first; the first one must match the running version (guards a forgotten update). */
export const latestChangelogVersion = () => CHANGELOG[0]?.version ?? APP_VERSION
