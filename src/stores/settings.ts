import { defineStore } from 'pinia'
import { reactive, watch, ref } from 'vue'
import type { DistanceUnit, Language, TemperatureUnit, TextSize } from '@/types'
import type { WheelSort } from '@/utils/tripOrder'
import { loadJSON, saveJSON, STORAGE_KEYS } from '@/utils/storage'
import { DEFAULT_AVATAR, cleanDisplayName, parseAvatar, type Avatar } from '@/utils/avatar'
import { MAX_CUSTOM_COLORS, SYNCED_KEYS, sanitizeSynced, type SyncedKey, type SyncedSettings } from '@/utils/syncSettings'
import { normalizeHex } from '@/utils/tripColor'
import { isLayoutMode, type LayoutMode } from '@/utils/layout'

export interface SettingsState {
  onboarded: boolean
  textSize: TextSize
  reduceMotion: boolean
  /** Per device (not synced): which layout to show. `auto` follows the screen. */
  layoutMode: LayoutMode
  /** Per device (not synced): open the last trip and tab on launch instead of Home. */
  reopenLast: boolean
  language: Language
  distance: DistanceUnit
  temperature: TemperatureUnit
  wheelSort: WheelSort // Home wheel: by date, or grouped by color
  reminders: { enabled: boolean; dailyStamp: boolean; tripCountdown: boolean; endOfDay: boolean; partner: boolean; stampTime: string; endOfDayTime: string }
  /** Per device: automatic sync, Wi-Fi only, last sync time, and the name and picture last sent to the server. `autoBackup` follows the person. */
  sync: { auto: boolean; wifiOnly: boolean; autoBackup: boolean; lastSyncedAt: number | null; namePushed?: string; picturePushed?: string; lastError?: { at: number; code: string } }
  account: { name: string; server: string } | null // `name` is the sign-in (email) address; the name people see is `profile.displayName`
  partner: { name: string; avatar?: string | null } | null // the linked travel partner (name and picture), as last seen by sync
  /** The person's own name and picture. Follows the person to every device. */
  profile: { displayName: string; avatar: Avatar }
  /** Custom trip colors used before (newest first); offered next to the preset swatches. Follows the person. */
  customColors: string[]
  /** Setting -> time it last changed here (ms). Lets sync keep the newest change per setting. */
  syncStamps: Partial<Record<SyncedKey, number>>
}

const defaults = (): SettingsState => ({
  onboarded: false,
  textSize: 'default',
  reduceMotion: false,
  layoutMode: 'auto',
  reopenLast: true,
  language: 'system',
  distance: 'km',
  temperature: 'c',
  wheelSort: 'date',
  reminders: { enabled: true, dailyStamp: true, tripCountdown: true, endOfDay: false, partner: true, stampTime: '18:00', endOfDayTime: '21:00' },
  sync: { auto: true, wifiOnly: false, autoBackup: true, lastSyncedAt: null },
  account: null,
  partner: null,
  profile: { displayName: '', avatar: { ...DEFAULT_AVATAR } },
  customColors: [],
  syncStamps: {},
})

export const TEXT_SCALE: Record<TextSize, string> = { small: '90%', default: '100%', large: '115%', largest: '130%' }

/** Reads one synced setting out of the state in the shape sync carries it. */
function readKey(s: SettingsState, key: SyncedKey): unknown {
  switch (key) {
    case 'displayName': return cleanDisplayName(s.profile.displayName) // a trailing space typed on the way is not a change
    case 'avatar': return s.profile.avatar
    case 'autoBackup': return s.sync.autoBackup
    default: return s[key]
  }
}
function writeKey(s: SettingsState, key: SyncedKey, value: unknown) {
  switch (key) {
    case 'displayName': s.profile.displayName = value as string; break
    case 'avatar': s.profile.avatar = value as Avatar; break
    case 'autoBackup': s.sync.autoBackup = value as boolean; break
    default: (s as unknown as Record<string, unknown>)[key] = value
  }
}

export const useSettingsStore = defineStore('settings', () => {
  const saved = loadJSON<Partial<SettingsState>>(STORAGE_KEYS.settings, {})
  const d = defaults()
  const state = reactive<SettingsState>({
    ...d, ...saved,
    layoutMode: isLayoutMode(saved.layoutMode) ? saved.layoutMode : 'auto',
    reopenLast: typeof saved.reopenLast === 'boolean' ? saved.reopenLast : true,
    reminders: { ...d.reminders, ...(saved.reminders ?? {}) },
    sync: { ...d.sync, ...(saved.sync ?? {}) },
    profile: {
      // Before profiles existed the name people edited here was stored in `account.name`; keep it unless it is the sign-in address.
      displayName: cleanDisplayName(saved.profile?.displayName ?? (saved.account && !saved.account.name.includes('@') ? saved.account.name : '')),
      avatar: parseAvatar(saved.profile?.avatar),
    },
    customColors: (sanitizeSynced('customColors', saved.customColors) as string[] | undefined) ?? [],
    syncStamps: saved.syncStamps && typeof saved.syncStamps === 'object' ? { ...saved.syncStamps } : {},
  })

  const saveFailed = ref(false)

  // Every change to a synced setting gets a time, unless it came from sync itself (see applySynced).
  const sig = (k: SyncedKey) => JSON.stringify(readKey(state, k))
  const sigs = new Map<SyncedKey, string>(SYNCED_KEYS.map((k) => [k, sig(k)]))
  function stampChanges() {
    const now = Date.now()
    for (const k of SYNCED_KEYS) {
      const s = sig(k)
      if (sigs.get(k) !== s) { sigs.set(k, s); state.syncStamps[k] = Math.max(now, (state.syncStamps[k] ?? 0) + 1) }
    }
  }
  watch(state, () => { stampChanges(); saveFailed.value = !saveJSON(STORAGE_KEYS.settings, state) }, { deep: true })

  /** What this device shares with the others. Settings that were never changed here carry no time, so they never beat another device's choice. */
  function synced(): SyncedSettings {
    stampChanges()
    const out: SyncedSettings = { values: {}, stamps: {} }
    for (const k of SYNCED_KEYS) {
      const at = state.syncStamps[k]
      if (at !== undefined) { out.values[k] = JSON.parse(JSON.stringify(readKey(state, k))); out.stamps[k] = at }
    }
    return out
  }
  /** Takes over merged settings from sync. Does not count as a local change (no new times). */
  function applySynced(next: SyncedSettings) {
    for (const k of SYNCED_KEYS) {
      const at = next.stamps[k], v = next.values[k]
      if (at === undefined || v === undefined) continue
      if (JSON.stringify(readKey(state, k)) !== JSON.stringify(v)) writeKey(state, k, JSON.parse(JSON.stringify(v)))
      sigs.set(k, sig(k)); state.syncStamps[k] = at
    }
  }

  /** Remembers a custom trip color for the picker (newest first). */
  function rememberColor(hex: string) {
    const h = normalizeHex(hex); if (!h) return
    state.customColors = [h, ...state.customColors.filter((c) => c !== h)].slice(0, MAX_CUSTOM_COLORS)
  }
  /** Changes a saved color in place (keeps its position; merges when the new one is already saved). */
  function replaceColor(from: string, to: string) {
    const f = normalizeHex(from), n = normalizeHex(to); if (!f || !n || f === n) return
    const list = state.customColors.map((c) => (c === f ? n : c))
    state.customColors = list.filter((c, i) => list.indexOf(c) === i)
  }
  function forgetColor(hex: string) { state.customColors = state.customColors.filter((c) => c !== normalizeHex(hex)) }

  /** Back to a fresh install (account deleted). The defaults carry no change times, so they never overwrite another account's settings. */
  function reset() {
    Object.assign(state, defaults())
    for (const k of SYNCED_KEYS) sigs.set(k, sig(k))
  }
  /**
   * Called when this device stops belonging to an account (sign out). Keeps every value but drops the change times and
   * the name last sent to the server, so nothing here can overwrite the settings of whichever account signs in next.
   */
  function detachFromAccount() {
    state.syncStamps = {}
    state.partner = null
    state.sync.namePushed = undefined
    state.sync.picturePushed = undefined
    state.sync.lastSyncedAt = null
    state.sync.lastError = undefined
  }
  return { state, saveFailed, reset, synced, applySynced, rememberColor, replaceColor, forgetColor, detachFromAccount }
})
