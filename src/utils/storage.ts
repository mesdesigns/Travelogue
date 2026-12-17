// Small, defensive localStorage wrapper. Never throws; reports failure so callers can warn the user.
export function loadJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    if (raw == null) return fallback
    return JSON.parse(raw) as T
  } catch {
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
} as const
