import { defineStore } from 'pinia'
import { reactive, watch } from 'vue'
import type { Currency, DistanceUnit, Language, TemperatureUnit, TextSize, WeekStart } from '@/types'
import { loadJSON, saveJSON, STORAGE_KEYS } from '@/utils/storage'

export interface SettingsState {
  onboarded: boolean
  textSize: TextSize
  reduceMotion: boolean
  language: Language
  currency: Currency
  distance: DistanceUnit
  temperature: TemperatureUnit
  weekStart: WeekStart
  hour24: boolean
  reminders: { enabled: boolean; dailyStamp: boolean; tripCountdown: boolean; endOfDay: boolean; partner: boolean; stampTime: string; endOfDayTime: string }
  sync: { auto: boolean; wifiOnly: boolean; autoBackup: boolean; lastSyncedAt: number | null }
  account: { name: string; server: string } | null
}

const defaults = (): SettingsState => ({
  onboarded: false,
  textSize: 'default',
  reduceMotion: false,
  language: 'system',
  currency: 'trip',
  distance: 'km',
  temperature: 'c',
  weekStart: 'monday',
  hour24: true,
  reminders: { enabled: true, dailyStamp: true, tripCountdown: true, endOfDay: false, partner: true, stampTime: '18:00', endOfDayTime: '21:00' },
  sync: { auto: true, wifiOnly: false, autoBackup: true, lastSyncedAt: null },
  account: null,
})

export const TEXT_SCALE: Record<TextSize, string> = { small: '90%', default: '100%', large: '115%', largest: '130%' }

export const useSettingsStore = defineStore('settings', () => {
  const saved = loadJSON<Partial<SettingsState>>(STORAGE_KEYS.settings, {})
  const d = defaults()
  const state = reactive<SettingsState>({
    ...d, ...saved,
    reminders: { ...d.reminders, ...(saved.reminders ?? {}) },
    sync: { ...d.sync, ...(saved.sync ?? {}) },
  })
  watch(state, () => { saveJSON(STORAGE_KEYS.settings, state) }, { deep: true })
  function reset() { Object.assign(state, defaults()) }
  return { state, reset }
})
