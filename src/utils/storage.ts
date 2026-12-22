/** Where an unreadable value is kept (before the demo suffix, so the live and demo lists stay apart). */
export const unreadableKey = (key: string) => key.replace(/(-demo)?$/, '-unreadable$1')

// Small, defensive localStorage wrapper. Never throws; reports failure so callers can warn the user.
// A value that exists but cannot be parsed is copied to "<key>-unreadable" first (the first copy is kept), because callers fall back
// to an empty state and the next save would otherwise overwrite the only remaining copy of the user's data.
export function loadJSON<T>(key: string, fallback: T): T {
  let raw: string | null = null
  try {
    raw = localStorage.getItem(key)
    if (raw == null) return fallback
    return JSON.parse(raw) as T
  } catch {
    if (raw != null) {
      try { if (localStorage.getItem(unreadableKey(key)) == null) localStorage.setItem(unreadableKey(key), raw) } catch { /* storage full: nothing more we can do here */ }
    }
    return fallback
  }
}

export function saveJSON(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value))
    return true
  } catch {
    return false // quota exceeded / private mode
  }
}

export const STORAGE_KEYS = {
  trips: 'travelogue-v2-trips',
  settings: 'travelogue-v2-settings',
  session: 'travelogue-v2-session',
  lastPlace: 'travelogue-v2-last-place', // per device: the trip and tab you were on, for "reopen where I left off"
} as const
