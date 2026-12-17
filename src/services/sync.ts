import { watch } from 'vue'
import { useTripsStore } from '@/stores/trips'
import { useSettingsStore } from '@/stores/settings'
import { mergeSnapshots, sameSnapshot } from '@/utils/syncMerge'
import { CloudError, fetchRemote, pushRemote } from './supabase'

let running: Promise<number> | null = null

/**
 * One full round: read the server copy, merge it with this device, adopt the result, upload it if it differs.
 * Merge + adopt happen with no `await` in between, so an edit made while the request was in flight is never overwritten.
 * Resolves with the sync time; throws CloudError otherwise (local data is untouched by a failed round).
 */
export function syncOnce(): Promise<number> {
  running ??= (async () => {
    const trips = useTripsStore()
    for (let attempt = 0; attempt < 4; attempt++) {
      const remote = await fetchRemote()
      const merged = remote ? mergeSnapshots(trips.snapshot(), remote.snapshot) : trips.snapshot()
      if (!sameSnapshot(merged, trips.snapshot())) trips.applySnapshot(merged)
      if (remote && sameSnapshot(merged, remote.snapshot)) return Date.now()
      try { await pushRemote(merged, remote ? remote.rev : null); return Date.now() }
      catch (e) { if (!(e instanceof CloudError && e.code === 'conflict')) throw e } // another device wrote first: merge again
    }
    throw new CloudError('conflict')
  })().finally(() => { running = null })
  return running
}

/** Keeps this device in step while the app is open: after edits, when it comes back to the foreground, and every minute. */
export function startAutoSync() {
  const settings = useSettingsStore()
  const trips = useTripsStore()
  const active = () => !!settings.state.account && settings.state.sync.auto && navigator.onLine !== false

  let timer: ReturnType<typeof setTimeout> | undefined
  let again = false
  const run = async () => {
    if (!active()) return
    if (running) { again = true; return }
    try { settings.state.sync.lastSyncedAt = await syncOnce() } catch { /* shown by the manual "Sync now"; retried on the next trigger */ }
    if (again) { again = false; schedule(500) }
  }
  const schedule = (ms = 2500) => { clearTimeout(timer); timer = setTimeout(run, ms) }

  watch(() => [trips.trips, trips.pool, trips.deleted], () => schedule(), { deep: true })
  watch(() => [settings.state.account, settings.state.sync.auto], () => schedule(100))
  window.addEventListener('online', () => schedule(100))
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') schedule(100) })
  setInterval(() => { if (document.visibilityState === 'visible') schedule(100) }, 60_000)
  schedule(100)
}
