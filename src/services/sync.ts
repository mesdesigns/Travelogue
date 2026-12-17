import { watch } from 'vue'
import { useTripsStore } from '@/stores/trips'
import { useSettingsStore } from '@/stores/settings'
import { mergeSnapshots, sameSnapshot } from '@/utils/syncMerge'
import type { Trip } from '@/types'
import { CloudError, fetchRemote, fetchSharedTrips, getPartnerRemote, insertSharedTrip, pushRemote, updateSharedTrip, type SharedRow } from './supabase'

let running: Promise<number> | null = null

const stampOf = (t: Trip) => t.updatedAt ?? t.createdAt ?? 0
const parseTrip = (raw: unknown, id: string): Trip | null => {
  const t = raw as Partial<Trip> | null
  return t && typeof t === 'object' && t.id === id && typeof t.destination === 'string' && Array.isArray(t.activities) ? (t as Trip) : null
}

/**
 * Shared trips with the travel partner. Rules (per trip, whole trip at once):
 * - newest edit wins; a write only lands if nobody wrote since this device read the row (compare-and-swap)
 * - ending sharing (or deleting a shared trip) never deletes the other person's copy: it just stops being shared
 * - when the link to the partner is gone, every shared trip stays on this device as a normal one
 * Merge + adopt happen with no `await` in between, so an edit made while the request was in flight is never overwritten.
 */
async function syncShared(): Promise<void> {
  const trips = useTripsStore()
  const settings = useSettingsStore()
  const partner = await getPartnerRemote()
  if (partner.status !== 'joined') {
    settings.state.partner = null
    for (const t of [...trips.sharedTrips]) trips.unshareLocal(t.id)
    trips.sharedDeletes.splice(0)
    return
  }
  settings.state.partner = { name: partner.name ?? '' }

  for (let attempt = 0; attempt < 4; attempt++) {
    const rows = await fetchSharedTrips()
    const byRow = new Map<string, SharedRow>(rows.map((r) => [r.trip_id, r]))

    // 1. take over what the server has
    for (const row of rows) {
      const local = trips.byId(row.trip_id)
      if (row.deleted) {
        if (local?.shared && trips.sharedRevs[row.trip_id] !== undefined) trips.unshareLocal(row.trip_id) // the partner stopped sharing it
        continue
      }
      const remote = parseTrip(row.data, row.trip_id)
      if (!remote || trips.sharedDeletes.includes(row.trip_id)) continue
      if (!local) { trips.adoptSharedTrip(remote); trips.sharedRevs[row.trip_id] = row.rev }
      else if (local.shared) {
        if (stampOf(remote) > stampOf(local)) trips.adoptSharedTrip(remote)
        trips.sharedRevs[row.trip_id] = row.rev
      } // a trip this person stopped sharing is left alone
    }

    // 2. send what is newer here
    try {
      for (const id of [...trips.sharedDeletes]) {
        const row = byRow.get(id)
        if (row && !row.deleted) await updateSharedTrip(id, row.rev, { deleted: true })
        trips.sharedDeletes.splice(trips.sharedDeletes.indexOf(id), 1)
      }
      for (const t of [...trips.sharedTrips]) {
        const row = byRow.get(t.id)
        const known = trips.sharedRevs[t.id]
        if (!row) {
          if (known !== undefined) { trips.unshareLocal(t.id); continue } // the server lost it (link ended): keep it as a personal trip
          await insertSharedTrip(t); trips.sharedRevs[t.id] = 1
        } else if (row.deleted) {
          if (known !== undefined) continue // handled above
          await updateSharedTrip(t.id, row.rev, { data: t, deleted: false }); trips.sharedRevs[t.id] = row.rev + 1 // shared again
        } else {
          const remote = parseTrip(row.data, t.id)
          if (!remote || stampOf(t) > stampOf(remote)) { await updateSharedTrip(t.id, row.rev, { data: t, deleted: false }); trips.sharedRevs[t.id] = row.rev + 1 }
        }
      }
      return
    } catch (e) { if (!(e instanceof CloudError && e.code === 'conflict')) throw e } // the partner wrote first: read again
  }
  throw new CloudError('conflict')
}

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
      if (remote && sameSnapshot(merged, remote.snapshot)) { await syncShared(); return Date.now() }
      try { await pushRemote(merged, remote ? remote.rev : null); await syncShared(); return Date.now() }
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

  watch(() => [trips.trips, trips.pool, trips.deleted, trips.sharedDeletes], () => schedule(), { deep: true })
  watch(() => [settings.state.account, settings.state.sync.auto], () => schedule(100))
  window.addEventListener('online', () => schedule(100))
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') schedule(100) })
  setInterval(() => { if (document.visibilityState === 'visible') schedule(100) }, 60_000)
  schedule(100)
}
