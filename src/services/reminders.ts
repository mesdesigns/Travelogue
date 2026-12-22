import { watch } from 'vue'
import { i18n } from '@/i18n'
import { useTripsStore } from '@/stores/trips'
import { useSettingsStore } from '@/stores/settings'
import { dueReminders } from '@/utils/reminders'
import { showNotification } from '@/utils/notify'
import { loadJSON, saveJSON } from '@/utils/storage'
import { isSandbox } from '@/utils/mode'

// Device-local on purpose: it is not backed up or synced, so two devices each remind you once instead of one silencing the other.
const SENT_KEY = 'travelogue-v2-reminders-sent'
const KEEP = 200

export const message = (key: string, p?: Record<string, unknown>): string => {
  const { t } = i18n.global
  return p && typeof p.count === 'number' ? t(key, { ...p, n: p.count }, p.count) : t(key, p ?? {})
}

/** Look at the clock once and show whatever is due. Returns how many were shown. */
export async function checkReminders(now = new Date()): Promise<number> {
  const trips = useTripsStore(), settings = useSettingsStore()
  const sent = loadJSON<string[]>(SENT_KEY, [])
  const due = dueReminders(trips.trips, settings.state.reminders, now, new Set(sent), message)
  let shown = 0
  for (const r of due) {
    if (!(await showNotification(r.title, r.body, r.id))) continue // not allowed (yet): keep it due for later
    sent.push(r.id); shown++
  }
  if (shown) saveJSON(SENT_KEY, sent.slice(-KEEP))
  return shown
}

/** Check on start, when the app comes back to the front, when anything relevant changes, and every minute while it is alive. */
export function startReminders(): void {
  if (isSandbox) return // sample trips must not send real notifications
  const run = () => { void checkReminders() }
  run()
  setInterval(run, 60_000)
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') run() })
  const settings = useSettingsStore(), trips = useTripsStore()
  watch(() => [settings.state.reminders, trips.trips], run, { deep: true })
}
