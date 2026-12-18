import { parseAvatar, cleanDisplayName } from '@/utils/avatar'
import { normalizeHex } from '@/utils/tripColor'

/**
 * The settings that follow a person from device to device, merged per setting (not per page):
 * whichever device changed a setting last wins that setting, so changing the text size on the phone and the
 * profile picture on the tablet keeps both. What is NOT here belongs to the device: whether it finished onboarding,
 * the account and server it signed in to, the partner link (read from the server), sync switches (Wi-Fi only,
 * automatic sync), the time of the last sync and which trip is selected.
 */
export const SYNCED_KEYS = [
  'displayName', 'avatar', 'textSize', 'reduceMotion', 'language', 'currency', 'distance', 'temperature', 'hour24', 'wheelSort', 'reminders', 'customColors', 'autoBackup',
] as const
export type SyncedKey = (typeof SYNCED_KEYS)[number]

export interface SyncedSettings {
  values: Partial<Record<SyncedKey, unknown>>
  /** Setting -> when it was last changed on any device (ms). */
  stamps: Partial<Record<SyncedKey, number>>
}
export const emptySynced = (): SyncedSettings => ({ values: {}, stamps: {} })

const oneOf = <T extends string>(list: readonly T[]) => (v: unknown): T | undefined => (list as readonly string[]).includes(v as string) ? (v as T) : undefined
const bool = (v: unknown) => (typeof v === 'boolean' ? v : undefined)
const time = (v: unknown, fallback: string) => (typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : fallback)
export const MAX_CUSTOM_COLORS = 7

/** Each sanitizer returns the cleaned value, or undefined when the value cannot be used (the setting is then ignored). */
const SANITIZE: Record<SyncedKey, (v: unknown) => unknown> = {
  displayName: (v) => (typeof v === 'string' ? cleanDisplayName(v) : undefined),
  avatar: (v) => (v && typeof v === 'object' ? parseAvatar(v) : undefined),
  textSize: oneOf(['small', 'default', 'large', 'largest'] as const),
  reduceMotion: bool,
  language: oneOf(['system', 'en', 'de', 'fr', 'ja'] as const),
  currency: oneOf(['trip', 'EUR', 'USD', 'GBP', 'CHF', 'JPY'] as const),
  distance: oneOf(['km', 'mi'] as const),
  temperature: oneOf(['c', 'f'] as const),
  hour24: bool,
  wheelSort: oneOf(['date', 'color'] as const),
  autoBackup: bool,
  reminders: (v) => {
    if (!v || typeof v !== 'object') return undefined
    const o = v as Record<string, unknown>
    const b = (k: string, d: boolean) => (typeof o[k] === 'boolean' ? (o[k] as boolean) : d)
    return {
      enabled: b('enabled', true), dailyStamp: b('dailyStamp', true), tripCountdown: b('tripCountdown', true), endOfDay: b('endOfDay', false), partner: b('partner', true),
      stampTime: time(o.stampTime, '18:00'), endOfDayTime: time(o.endOfDayTime, '21:00'),
    }
  },
  customColors: (v) => {
    if (!Array.isArray(v)) return undefined
    const out: string[] = []
    for (const c of v) { const h = normalizeHex(c); if (h && !out.includes(h)) out.push(h) }
    return out.slice(0, MAX_CUSTOM_COLORS)
  },
}
export const sanitizeSynced = (key: SyncedKey, v: unknown): unknown => SANITIZE[key](v)

/** Accepts whatever the server returned; settings it does not understand (a newer app version) are dropped, not guessed. */
export function parseSynced(raw: unknown): SyncedSettings {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Partial<SyncedSettings>
  const out = emptySynced()
  const values = (o.values && typeof o.values === 'object' ? o.values : {}) as Record<string, unknown>
  const stamps = (o.stamps && typeof o.stamps === 'object' ? o.stamps : {}) as Record<string, unknown>
  for (const key of SYNCED_KEYS) {
    const v = SANITIZE[key](values[key])
    const at = stamps[key]
    if (v !== undefined && typeof at === 'number' && Number.isFinite(at)) { out.values[key] = v; out.stamps[key] = at }
  }
  return out
}

/** Per setting, the newer change wins; on a tie this device keeps its own value. */
export function mergeSynced(local: SyncedSettings, remote: SyncedSettings): SyncedSettings {
  const out = emptySynced()
  for (const key of SYNCED_KEYS) {
    const l = local.stamps[key], r = remote.stamps[key]
    const takeRemote = r !== undefined && (l === undefined || r > l)
    const from = takeRemote ? remote : local
    if (from.stamps[key] !== undefined && from.values[key] !== undefined) { out.values[key] = from.values[key]; out.stamps[key] = from.stamps[key] }
  }
  return out
}

export function sameSynced(a: SyncedSettings, b: SyncedSettings): boolean {
  return JSON.stringify(SYNCED_KEYS.map((k) => [a.values[k] ?? null, a.stamps[k] ?? null])) === JSON.stringify(SYNCED_KEYS.map((k) => [b.values[k] ?? null, b.stamps[k] ?? null]))
}
