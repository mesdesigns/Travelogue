import { usePhotosStore } from '@/stores/photos'
import type { PhotoRecord } from '@/utils/photoDb'
import { CloudError, deletePhotoRemote, fetchPhotoData, fetchPhotoHeads, insertPhoto, type PhotoHead } from './supabase'

/**
 * Brings the photos of this device and the server (own ones plus the travel partner's on shared trips) in step.
 * Per photo: one that only one side has is copied to the other; a delete wins. Rows never change otherwise.
 * One photo the server refuses must not hold back the others; the round still reports the failure.
 */
export async function syncPhotos(): Promise<void> {
  const photos = usePhotosStore()
  await photos.load()
  if (photos.loadFailed) throw new CloudError('unknown', 'photos-unreadable') // without knowing what is here, nothing is safe to do

  let heads: PhotoHead[]
  try { heads = await fetchPhotoHeads(); photos.serverMissing = false } catch (e) {
    if (e instanceof CloudError && e.code === 'unavailable') { photos.serverMissing = true; return }
    throw e
  }
  const remote = new Map<string, { head: PhotoHead; deleted: boolean; alive: boolean }>() // both partners may hold a row for one photo
  for (const h of heads) {
    const seen = remote.get(h.id) ?? { head: h, deleted: false, alive: false }
    if (h.deleted) seen.deleted = true
    else { seen.alive = true; seen.head = h }
    remote.set(h.id, seen)
  }

  let failed: unknown
  const attempt = async (work: () => Promise<unknown>) => {
    try { await work() } catch (e) {
      if (e instanceof CloudError && (e.code === 'unreachable' || e.code === 'credentials')) throw e
      failed ??= e
    }
  }
  const stored = async (list: PhotoRecord[]) => { if (!(await photos.put(list))) throw new CloudError('unknown', 'storage-full') }

  const wanted: PhotoHead[] = []
  for (const [id, { head, deleted, alive }] of remote) {
    const mine = photos.records.get(id)
    if (deleted) {
      if (mine && !mine.deleted) await attempt(() => stored([{ ...mine, data: '', deleted: true }]))
      if (alive) await attempt(() => deletePhotoRemote(id))
    } else if (!mine) wanted.push(head)
    else if (mine.deleted && !mine.local) await attempt(() => deletePhotoRemote(id))
  }
  for (let i = 0; i < wanted.length; i += 5) {
    const batch = wanted.slice(i, i + 5)
    await attempt(async () => {
      const data = await fetchPhotoData(batch.map((h) => h.id))
      await stored(batch.flatMap((h) => {
        const image = data.get(h.id)
        return image && !photos.records.get(h.id) ? [{ id: h.id, tripId: h.trip_id, activityId: h.activity_id, addedAt: h.added_at, data: image }] : []
      }))
    })
  }
  for (const r of [...photos.records.values()]) {
    if (r.deleted || remote.has(r.id)) continue
    await attempt(async () => { try { await insertPhoto(r) } catch (e) { if (!(e instanceof CloudError && e.code === 'conflict')) throw e } })
  }
  if (failed) throw failed
}
