// Activity photos live in IndexedDB: many pictures do not fit in localStorage (about 5 MB for everything).
import { KEY_SUFFIX } from '@/utils/mode'

export interface PhotoRecord {
  id: string
  tripId: string
  activityId: string
  addedAt: number
  data: string // data URL (resized JPEG); '' once deleted
  /** Removed. The record stays, so sync does not bring the photo back. */
  deleted?: boolean
  /** Only forgotten on this device (wipe): never sent to the server as a delete, the travel partner keeps theirs. */
  local?: boolean
}

export const PHOTO_DB = 'travelogue-v2-photos' + KEY_SUFFIX
const STORE = 'photos'
/** Unit tests have no IndexedDB; a browser without it must report failure instead of pretending to save. */
const memory = new Map<string, PhotoRecord>()
const testing = () => typeof indexedDB === 'undefined' && import.meta.env.MODE === 'test'

let opening: Promise<IDBDatabase> | null = null
function db(): Promise<IDBDatabase> {
  opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open(PHOTO_DB, 1)
    req.onupgradeneeded = () => { req.result.createObjectStore(STORE, { keyPath: 'id' }) }
    req.onsuccess = () => { req.result.onversionchange = () => { req.result.close(); opening = null }; resolve(req.result) }
    req.onerror = () => reject(req.error)
  }).catch((e) => { opening = null; throw e })
  return opening
}

export async function readPhotos(): Promise<PhotoRecord[]> {
  if (testing()) return [...memory.values()]
  const d = await db()
  return new Promise((resolve, reject) => {
    const req = d.transaction(STORE).objectStore(STORE).getAll()
    req.onsuccess = () => resolve(req.result as PhotoRecord[])
    req.onerror = () => reject(req.error)
  })
}

/** Resolves only once the records are really on disk; rejects (full storage, private mode) otherwise. */
export async function writePhotos(records: PhotoRecord[]): Promise<void> {
  if (testing()) { for (const r of records) memory.set(r.id, { ...r }); return }
  const d = await db()
  return new Promise((resolve, reject) => {
    const tx = d.transaction(STORE, 'readwrite')
    for (const r of records) tx.objectStore(STORE).put({ ...r })
    tx.oncomplete = () => resolve()
    tx.onerror = tx.onabort = () => reject(tx.error)
  })
}

export async function clearPhotos(): Promise<void> {
  if (testing()) { memory.clear(); return }
  const d = await db()
  return new Promise((resolve, reject) => {
    const tx = d.transaction(STORE, 'readwrite')
    tx.objectStore(STORE).clear()
    tx.oncomplete = () => resolve()
    tx.onerror = tx.onabort = () => reject(tx.error)
  })
}
