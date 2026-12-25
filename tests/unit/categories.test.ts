import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { CATEGORIES } from '@/types'
import { normalizeCategory } from '@/utils/categories'
import { parseBackup } from '@/utils/backup'
import { useTripsStore } from '@/stores/trips'
import { STORAGE_KEYS } from '@/utils/storage'

describe('tags (categories)', () => {
  it('are broad enough to fit most activities', () => {
    expect([...CATEGORIES]).toEqual(['food', 'culture', 'nature', 'shopping', 'events', 'cozy', 'other'])
  })
  it('maps the old tags onto the new ones', () => {
    expect(['food', 'sight', 'museum', 'nature', 'walk', 'shopping', 'other'].map(normalizeCategory))
      .toEqual(['food', 'culture', 'culture', 'nature', 'nature', 'shopping', 'other'])
  })
  it('retires activity, getting around and nightlife: nightlife became events, the others became other', () => {
    expect(['nightlife', 'activity', 'transport'].map(normalizeCategory)).toEqual(['events', 'other', 'other'])
  })
  it('falls back to other for anything unknown', () => {
    expect(normalizeCategory('spaceship')).toBe('other')
    expect(normalizeCategory(undefined)).toBe('other')
  })
})

describe('data saved with the old tags', () => {
  beforeEach(() => { setActivePinia(createPinia()); localStorage.clear() })
  const old = {
    id: 't1', destination: 'Paris', code: 'PAR', start: '2027-05-01', end: '2027-05-05', colorIndex: 2, createdAt: 1, todos: [],
    activities: [{ id: 'a1', title: 'Louvre', date: '2027-05-02', category: 'museum', done: false }, { id: 'a2', title: 'Seine', date: '2027-05-03', category: 'walk', done: false }],
    ideas: [{ id: 'i1', title: 'Tower', category: 'sight' }],
  }
  it('is converted when the app loads it', () => {
    localStorage.setItem(STORAGE_KEYS.trips, JSON.stringify({ version: 1, trips: [old], selectedId: null }))
    const t = useTripsStore().trips[0]
    expect(t.activities.map((a) => a.category)).toEqual(['culture', 'nature'])
    expect(t.ideas[0].category).toBe('culture')
  })
  it('is converted, not rejected, when a backup file is imported', () => {
    const res = parseBackup(JSON.stringify({ app: 'travelogue', format: 1, exportedAt: new Date().toISOString(), trips: [old], prefs: {} }))
    expect(res.ok).toBe(true)
    if (res.ok) expect(res.data.trips[0].activities.map((a) => a.category)).toEqual(['culture', 'nature'])
  })
})

describe('idea pool and sync data with retired tags', () => {
  beforeEach(() => { setActivePinia(createPinia()); localStorage.clear() })
  it('converts waiting ideas saved with a retired tag', () => {
    localStorage.setItem(STORAGE_KEYS.trips, JSON.stringify({ version: 1, trips: [], selectedId: null, pool: [{ id: 'p1', title: 'Bar', category: 'nightlife', colorIndex: 1, from: 'Rome 2026' }, { id: 'p2', title: 'Metro', category: 'transport', colorIndex: 1, from: 'Rome 2026' }] }))
    expect(useTripsStore().pool.map((p) => p.category)).toEqual(['events', 'other'])
  })
  it('converts what an older device uploads (a copy that still has the retired tags)', () => {
    const s = useTripsStore()
    s.applySnapshot({ version: 1, trips: [{ id: 't', destination: 'Rome', code: 'ROM', start: '2027-01-01', end: '2027-01-03', colorIndex: 0, createdAt: 1, todos: [], ideas: [], activities: [{ id: 'a', title: 'Club', date: '2027-01-02', category: 'nightlife' as never, done: false }] }], pool: [{ id: 'p', title: 'Bus', category: 'transport' as never, colorIndex: 0, from: 'x' }], poolUpdatedAt: 1, deleted: {}, privateTodos: {} })
    expect(s.trips[0].activities[0].category).toBe('events')
    expect(s.pool[0].category).toBe('other')
  })
})

describe('cozy tag', () => {
  beforeEach(() => { setActivePinia(createPinia()); localStorage.clear() })
  const trip = {
    id: 't1', destination: 'Home', code: 'HOM', start: '2027-05-01', end: '2027-05-05', colorIndex: 2, createdAt: 1, todos: [],
    activities: [{ id: 'a1', title: 'Manicure', date: '2027-05-02', category: 'cozy', done: false }],
    ideas: [{ id: 'i1', title: 'Movie', category: 'cozy' }],
  }
  it('survives a reload', () => {
    localStorage.setItem(STORAGE_KEYS.trips, JSON.stringify({ version: 1, trips: [trip], selectedId: null }))
    const t = useTripsStore().trips[0]
    expect([t.activities[0].category, t.ideas[0].category]).toEqual(['cozy', 'cozy'])
  })
  it('survives a backup import', () => {
    const res = parseBackup(JSON.stringify({ app: 'travelogue', format: 1, exportedAt: new Date().toISOString(), trips: [trip], prefs: {} }))
    expect(res.ok).toBe(true)
    if (res.ok) expect(res.data.trips[0].activities[0].category).toBe('cozy')
  })
})
