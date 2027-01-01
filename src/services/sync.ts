import { watch } from 'vue'
import { useTripsStore } from '@/stores/trips'
import { useSettingsStore } from '@/stores/settings'
import { usePhotosStore } from '@/stores/photos'
import { syncPhotos } from './photoSync'
import { mergeSnapshots, sameSnapshot, type SyncSnapshot } from '@/utils/syncMerge'
import type { Trip } from '@/types'
import { connection, onMobileData } from '@/utils/network'
import { imageFingerprint, isAvatarImage } from '@/utils/avatar'
import { CloudError, fetchRemote, setDisplayNameRemote, setPictureRemote, fetchSharedTrips, getPartnerRemote, insertSharedTrip, pushRemote, updateSharedTrip, type SharedRow } from './supabase'

let running: Promise<number> | null = null

const stampOf = (t: Trip) => t.updatedAt ?? t.createdAt ?? 0
const parseTrip = (raw: unknown, id: string): Trip | null => {
  const t = raw as Partial<Trip> | null
  return t && typeof t === 'object' && t.id === id && typeof t.destination === 'string' && Array.isArray(t.activities) ? (t as Trip) : null
}

/**
 * Shared trips with the travel partner. While linked, every trip of both people is shared. Rules (per trip, whole trip at once):
 * - a trip is only marked shared once the server has it, so one it refuses (too large) stays in the personal copy
 * - switching a trip off leaves a tombstone row, which is what keeps it from being shared again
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
  settings.state.partner = { name: partner.name ?? '', avatar: isAvatarImage(partner.avatar) ? partner.avatar : null }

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
      if (local) trips.markShared(row.trip_id) // e.g. another of your devices shared it
      if (!local || stampOf(remote) > stampOf(local)) trips.adoptSharedTrip(remote)
      trips.sharedRevs[row.trip_id] = row.rev
    }

    // 2. send what is newer here; one trip the server refuses must not hold back the others
    let failed: unknown
    const refused = (e: unknown) => {
      if (e instanceof CloudError && (e.code === 'unreachable' || e.code === 'credentials')) throw e
      failed ??= e
    }
    try {
      for (const id of [...trips.sharedDeletes]) {
        const row = byRow.get(id)
        if (row && !row.deleted) await updateSharedTrip(id, row.rev, { deleted: true })
        else if (!row && trips.byId(id)) { // switched off before it ever got there: leave the tombstone, with nothing of the trip in it
          await insertSharedTrip({ id } as Trip)
          await updateSharedTrip(id, 1, { deleted: true })
        }
        trips.sharedDeletes.splice(trips.sharedDeletes.indexOf(id), 1)
      }
      for (const t of [...trips.sharedTrips]) {
        const row = byRow.get(t.id)
        const known = trips.sharedRevs[t.id]
        try {
          if (!row) {
            if (known !== undefined) { trips.unshareLocal(t.id); continue } // the server lost it (link ended): keep it as a personal trip
            await insertSharedTrip(trips.outbound(t)); trips.sharedRevs[t.id] = 1
          } else if (row.deleted) {
            if (known !== undefined) continue // handled above
            await updateSharedTrip(t.id, row.rev, { data: trips.outbound(t), deleted: false }); trips.sharedRevs[t.id] = row.rev + 1 // shared again
          } else {
            const remote = parseTrip(row.data, t.id)
            if (!remote || stampOf(t) > stampOf(remote)) { await updateSharedTrip(t.id, row.rev, { data: trips.outbound(t), deleted: false }); trips.sharedRevs[t.id] = row.rev + 1 }
          }
        } catch (e) { refused(e) }
      }
      // 3. share everything else. A trip with any row is left alone here: a tombstone means it was switched off or deleted.
      for (const t of [...trips.trips]) {
        if (t.shared || byRow.has(t.id) || trips.sharedDeletes.includes(t.id)) continue
        try { await insertSharedTrip(trips.outbound({ ...t, shared: true })) } catch (e) { refused(e); continue }
        if (!trips.byId(t.id)) { trips.sharedDeletes.push(t.id); continue } // deleted while uploading
        trips.sharedRevs[t.id] = 1
        trips.markShared(t.id)
      }
      if (failed) throw failed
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
    const settings = useSettingsStore()
    const local = (): SyncSnapshot => ({ ...trips.snapshot(), settings: settings.synced() })
    // Travel-partner sharing is optional: when its tables are missing on the server the personal sync still counts as done.
    const finish = async () => {
      try {
        try { await syncShared() } catch (e) { if (!(e instanceof CloudError && e.code === 'unavailable')) throw e }
        await syncPhotos() // after the shared trips: the partner may only see photos of a trip that is shared
      }
      finally { await pushName(); await pushPicture() } // best effort, so the partner gets name and picture even when sharing trips failed
      return Date.now()
    }
    for (let attempt = 0; attempt < 4; attempt++) {
      const remote = await fetchRemote()
      const mine = local()
      const merged = remote ? mergeSnapshots(mine, remote.snapshot) : mine
      if (!sameSnapshot(merged, mine)) { trips.applySnapshot(merged); settings.applySynced(merged.settings) }
      if (remote && sameSnapshot(merged, remote.snapshot)) return finish()
      try { await pushRemote(merged, remote ? remote.rev : null); return await finish() }
      catch (e) { if (!(e instanceof CloudError && e.code === 'conflict')) throw e } // another device wrote first: merge again
    }
    throw new CloudError('conflict')
  })().finally(() => { running = null })
  return running
}

/**
 * The display name also lives on the server account, so a travel partner sees it instead of an address.
 * Best effort: a failure is retried on the next round and never fails the sync.
 */
async function pushName() {
  const s = useSettingsStore().state
  const name = s.profile.displayName
  if (name === (s.sync.namePushed ?? '')) return
  try { await setDisplayNameRemote(name); s.sync.namePushed = name } catch { /* next round */ }
}

/**
 * The profile picture also lives on the server (its own small record), so the travel partner sees it.
 * Best effort like the name: a failure (offline, or the server's schema.sql not updated yet) is retried on the next round.
 */
async function pushPicture() {
  const s = useSettingsStore().state
  const image = s.profile.avatar.image
  const mark = imageFingerprint(image)
  if (mark === (s.sync.picturePushed ?? '')) return
  try { await setPictureRemote(image); s.sync.picturePushed = mark } catch { /* next round */ }
}

/** Remembers why the last round failed, so the sync screens can say it (a signed-out device needs a different message than being offline). */
export function noteSyncError(e: unknown) {
  const code = e instanceof CloudError ? e.code : 'unknown'
  useSettingsStore().state.sync.lastError = { at: Date.now(), code }
}

/** Keeps this device in step while the app is open: after edits, when it comes back to the foreground, and every minute. */
export function startAutoSync() {
  const settings = useSettingsStore()
  const trips = useTripsStore()
  const photos = usePhotosStore()
  const active = () => !!settings.state.account && settings.state.sync.auto && navigator.onLine !== false && !(settings.state.sync.wifiOnly && onMobileData())

  let timer: ReturnType<typeof setTimeout> | undefined
  let again = false
  const run = async () => {
    if (!active()) return
    if (running) { again = true; return }
    try { settings.state.sync.lastSyncedAt = await syncOnce(); settings.state.sync.lastError = undefined } catch (e) { noteSyncError(e) } // shown on the sync screens; retried on the next trigger
    if (again) { again = false; schedule(500) }
  }
  const schedule = (ms = 2500) => { clearTimeout(timer); timer = setTimeout(run, ms) }

  watch(() => [trips.trips, trips.pool, trips.deleted, trips.sharedDeletes, settings.state.syncStamps, settings.state.profile.displayName], () => schedule(), { deep: true })
  watch(() => photos.edits, () => schedule())
  watch(() => [settings.state.account, settings.state.sync.auto], () => schedule(100))
  watch(() => !!settings.state.partner, () => schedule(100)) // just linked: share right away
  window.addEventListener('online', () => schedule(100))
  connection()?.addEventListener('change', () => schedule(100)) // back on Wi-Fi
  watch(() => settings.state.sync.wifiOnly, () => schedule(100))
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') schedule(100) })
  setInterval(() => { if (document.visibilityState === 'visible') schedule(100) }, 60_000)
  schedule(100)
}
