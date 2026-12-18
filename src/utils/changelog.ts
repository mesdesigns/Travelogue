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
    version: '0.2.0',
    date: '2026-12-18',
    changes: [
      'To-dos now stay on your device. Switch on “Share to-dos” in a trip to sync them.',
      'Hold the tab you are on and swipe up: add an activity (Today), open the idea drawer (Planner) or conclude the trip (Stamps). The round button is gone.',
      'The dock steps aside while the keyboard or a drawer is open.',
      'Turn an activity back into an idea: drag it onto the ideas tray in the Planner, or use the new button when editing it.',
      'Trip colours are yours: mix one and it becomes a swatch for next time.',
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
      'Custom trip colours, swipe gestures and smoother motion, with a reduce-motion option.',
      'Works offline and can be installed on your home screen.',
    ],
  },
]

/** Entries are newest first; the first one must match the running version (guards a forgotten update). */
export const latestChangelogVersion = () => CHANGELOG[0]?.version ?? APP_VERSION
