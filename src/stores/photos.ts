import { defineStore } from 'pinia'
import { computed, ref, shallowRef, triggerRef } from 'vue'
import { clearPhotos, readPhotos, writePhotos, type PhotoRecord } from '@/utils/photoDb'
import { uid } from '@/utils/id'

/**
 * The pictures of activities (any number per activity). Kept apart from the trips on purpose: every photo is its own record,
 * so two people adding pictures at the same time never overwrite each other (trips are merged as a whole, newest wins).
 * Photos from older versions (`Activity.photo`) stay where they are and are shown alongside these.
 */
export const usePhotosStore = defineStore('photos', () => {
  const records = shallowRef(new Map<string, PhotoRecord>())
  const loaded = ref(false)
  const loadFailed = ref(false)
  /** The server has no photo table yet (supabase/schema.sql was not run again): photos stay on this device. */
  const serverMissing = ref(false)
  /** Counts changes made here (not ones that arrived through sync), so auto-sync knows to send them. */
  const edits = ref(0)

  let loading: Promise<void> | null = null
  function load(): Promise<void> {
    loading ??= readPhotos().then(
      (list) => { for (const r of list) records.value.set(r.id, r); loaded.value = true; loadFailed.value = false; triggerRef(records) },
      () => { loadFailed.value = true; loading = null },
    )
    return loading
  }

  const byActivity = computed(() => {
    const map = new Map<string, PhotoRecord[]>()
    for (const r of records.value.values()) {
      if (r.deleted) continue
      const list = map.get(r.activityId)
      if (list) list.push(r); else map.set(r.activityId, [r])
    }
    for (const list of map.values()) list.sort((a, b) => a.addedAt - b.addedAt || a.id.localeCompare(b.id))
    return map
  })
  const forActivity = (activityId: string) => byActivity.value.get(activityId) ?? []
  /** Every photo that still exists (backups). */
  const live = () => [...records.value.values()].filter((r) => !r.deleted)

  /** Saves to disk first; only what is really stored appears. False when the device refused. */
  async function put(list: PhotoRecord[]): Promise<boolean> {
    if (!list.length) return true
    try { await writePhotos(list) } catch { return false }
    for (const r of list) records.value.set(r.id, r)
    triggerRef(records)
    return true
  }

  async function add(tripId: string, activityId: string, images: string[]): Promise<boolean> {
    await load()
    const now = Date.now()
    const ok = await put(images.map((data, i) => ({ id: uid(), tripId, activityId, addedAt: now + i, data })))
    if (ok && images.length) {
      edits.value++
      void navigator.storage?.persist?.().catch(() => false) // ask the browser not to throw pictures away when space runs low
    }
    return ok
  }

  async function remove(ids: string[]): Promise<boolean> {
    const gone = ids.flatMap((id) => { const r = records.value.get(id); return r ? [{ ...r, data: '', deleted: true, local: undefined }] : [] })
    const ok = await put(gone)
    if (ok && gone.length) edits.value++
    return ok
  }

  /** Wipe: drop the pictures from this device without deleting them for anyone else. */
  const forget = (ids: string[]) => put(ids.flatMap((id) => { const r = records.value.get(id); return r ? [{ ...r, data: '', deleted: true, local: true }] : [] }))

  /** Import: adds the file's photos, never removes any. A photo deleted since the export comes back as a new one. */
  async function restore(list: PhotoRecord[]): Promise<boolean> {
    await load()
    const add = list.flatMap((r) => {
      const have = records.value.get(r.id)
      if (!have) return [r]
      if (!have.deleted) return []
      return [have.local ? r : { ...r, id: uid() }] // a real delete may already be on the server under the old id
    })
    const ok = await put(add)
    if (ok && add.length) edits.value++
    return ok
  }

  /** Account deletion: nothing stays. */
  async function clear() {
    await load()
    try { await clearPhotos() } catch { return }
    records.value = new Map()
  }

  return { records, loaded, loadFailed, serverMissing, edits, load, forActivity, byActivity, live, put, add, remove, forget, restore, clear }
})
