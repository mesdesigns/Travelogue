import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { nextTick } from 'vue'
import { useTripsStore } from '@/stores/trips'
import { STORAGE_KEYS } from '@/utils/storage'
import { buildBackup, importBackup, parseBackup, serializeBackup } from '@/utils/backup'

// The idea pool: colour means "same place". Activities you did not do, and ideas you never planned, wait in the pool of
// the trip's colour and appear in the next trip of that colour.
function setup() {
  const s = useTripsStore()
  const paris = s.addTrip({ destination: 'Paris', start: '2027-01-03', end: '2027-01-05', colorIndex: 3 })
  s.addActivity(paris.id, { title: 'Louvre', category: 'culture', date: '2027-01-03' })
  s.addActivity(paris.id, { title: 'Picnic', category: 'food', date: '2027-01-04', time: '13:00' })
  s.addIdea(paris.id, 'Sunset on the Seine', 'nature')
  const louvre = paris.activities[0]
  vi.setSystemTime(new Date(2027, 0, 3, 12)); s.toggleStamp(paris.id, louvre.id) // stamped on the day
  vi.setSystemTime(new Date(2027, 0, 10, 12))
  return { s, paris }
}

describe('idea pool', () => {
  beforeEach(() => { setActivePinia(createPinia()); localStorage.clear(); vi.useFakeTimers(); vi.setSystemTime(new Date(2027, 0, 10, 12)) })
  afterEach(() => vi.useRealTimers())

  it('concluding moves unstamped activities and unplanned ideas into the pool of the trip colour, and keeps only stamps in the booklet', () => {
    const { s, paris } = setup()
    expect(s.concludeTrip(paris.id)).toBe(true)
    expect(s.pool.map((i) => i.title).sort()).toEqual(['Picnic', 'Sunset on the Seine'])
    expect(s.pool.every((i) => i.colorIndex === 3 && i.from === 'Paris 2027')).toBe(true)
    expect(s.pool.find((i) => i.title === 'Picnic')).toMatchObject({ category: 'food', time: '13:00' })
    expect(paris.activities.map((a) => a.title)).toEqual(['Louvre'])
    expect(paris.ideas).toEqual([])
    expect(paris.booklet).toMatchObject({ skipped: 1 })
  })

  it('a new trip of the same colour starts with those ideas, and they leave the pool; another colour does not', () => {
    const { s, paris } = setup()
    s.concludeTrip(paris.id)
    const other = s.addTrip({ destination: 'Oslo', start: '2027-06-01', end: '2027-06-03', colorIndex: 1 })
    expect(other.ideas).toEqual([]); expect(s.pool).toHaveLength(2)
    const next = s.addTrip({ destination: 'Paris', start: '2027-09-01', end: '2027-09-03', colorIndex: 3 })
    expect(next.ideas.map((i) => i.title).sort()).toEqual(['Picnic', 'Sunset on the Seine'])
    expect(s.pool).toEqual([])
  })

  it('recolouring a trip into a colour with waiting ideas hands them over', () => {
    const { s, paris } = setup()
    s.concludeTrip(paris.id)
    const t = s.addTrip({ destination: 'Rome', start: '2027-09-01', end: '2027-09-03', colorIndex: 0 })
    s.updateTrip(t.id, { colorIndex: 3 })
    expect(t.ideas).toHaveLength(2)
    expect(s.pool).toEqual([])
  })

  it('if a trip of that colour is already planned, the ideas go straight into it', () => {
    const { s, paris } = setup()
    const later = s.addTrip({ destination: 'Paris', start: '2027-09-01', end: '2027-09-03', colorIndex: 3 })
    s.concludeTrip(paris.id)
    expect(later.ideas.map((i) => i.title).sort()).toEqual(['Picnic', 'Sunset on the Seine'])
    expect(s.pool).toEqual([])
  })

  it('deleting a trip or restoring a booklet does not touch the pool; a restored trip comes back without the moved activities', () => {
    const { s, paris } = setup()
    s.concludeTrip(paris.id)
    s.restoreTrip(paris.id)
    expect(paris.activities.map((a) => a.title)).toEqual(['Louvre'])
    expect(s.pool).toHaveLength(2)
    s.deleteTrip(paris.id)
    expect(s.pool).toHaveLength(2)
  })

  it('restoring makes a live trip again, selects it, and can be undone with the same booklet', () => {
    const { s, paris } = setup()
    s.concludeTrip(paris.id, 'cover-data')
    expect(s.booklets.map((b) => b.id)).toEqual([paris.id])
    const before = s.restoreTrip(paris.id)
    expect(before).toMatchObject({ cover: 'cover-data' })
    expect(s.booklets).toEqual([])
    expect(s.activeTrips.map((x) => x.id)).toContain(paris.id)
    expect(s.selected?.id).toBe(paris.id)
    expect(paris.booklet).toBeUndefined()
    s.setBooklet(paris.id, before)
    expect(s.booklets.map((b) => b.id)).toEqual([paris.id])
    expect(s.restoreTrip('missing')).toBeUndefined()
  })

  it('single ideas and a whole colour can be deleted, and undone', () => {
    const { s, paris } = setup()
    s.concludeTrip(paris.id)
    const [first] = s.pool
    const removed = s.removePoolIdea(first.id)!
    expect(s.pool).toHaveLength(1)
    s.restorePoolIdeas([removed])
    expect(s.pool).toHaveLength(2)
    const all = s.clearPool(3)
    expect(all).toHaveLength(2); expect(s.pool).toEqual([])
  })

  it('is saved and reloaded, and wiping removes it too', async () => {
    const { s, paris } = setup()
    s.concludeTrip(paris.id)
    await nextTick()
    expect(JSON.parse(localStorage.getItem(STORAGE_KEYS.trips)!).pool).toHaveLength(2)
    setActivePinia(createPinia())
    expect(useTripsStore().pool).toHaveLength(2)
    useTripsStore().wipeAll()
    expect(useTripsStore().pool).toEqual([])
  })

  it('old saved data without a pool still loads', () => {
    localStorage.setItem(STORAGE_KEYS.trips, JSON.stringify({ version: 1, trips: [], selectedId: null }))
    expect(useTripsStore().pool).toEqual([])
  })
})

describe('pool in backups', () => {
  const pool = [{ id: 'p1', title: 'Picnic', category: 'food' as const, time: '13:00', colorIndex: 3, from: 'Paris 2027' }]
  it('is exported, parsed and imported', () => {
    const file = buildBackup([], {}, new Date(), pool)
    const res = parseBackup(serializeBackup(file))
    expect(res.ok && res.data.pool).toEqual(pool)
    const mem = new Map<string, string>()
    const storage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) }
    expect(importBackup(serializeBackup(file), storage).ok).toBe(true)
    expect(JSON.parse(mem.get(STORAGE_KEYS.trips)!).pool).toEqual(pool)
  })
  it('older files without a pool import with an empty one; broken pool entries are refused', () => {
    const old = JSON.stringify({ app: 'travelogue', format: 1, trips: [], prefs: {} })
    const res = parseBackup(old)
    expect(res.ok && res.data.pool).toEqual([])
    const bad = JSON.stringify({ app: 'travelogue', format: 1, trips: [], prefs: {}, pool: [{ id: 'x', title: 5 }] })
    expect(parseBackup(bad)).toMatchObject({ ok: false, error: 'shape' })
  })
  it('legacy tags in the pool are converted', () => {
    const f = JSON.stringify({ app: 'travelogue', format: 1, trips: [], prefs: {}, pool: [{ id: 'x', title: 'T', category: 'museum', colorIndex: 1, from: 'Rome 2026' }] })
    const res = parseBackup(f)
    expect(res.ok && res.data.pool[0].category).toBe('culture')
  })
})
