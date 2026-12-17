import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { CATEGORIES } from '@/types'
import { normalizeCategory } from '@/utils/categories'
import { parseBackup } from '@/utils/backup'
import { useTripsStore } from '@/stores/trips'
import { STORAGE_KEYS } from '@/utils/storage'

describe('tags (categories)', () => {
  it('are broad enough to fit most activities', () => {
    expect([...CATEGORIES]).toEqual(['food', 'culture', 'nature', 'activity', 'shopping', 'nightlife', 'transport', 'other'])
  })
  it('maps the old tags onto the new ones', () => {
    expect(['food', 'activity', 'sight', 'museum', 'nature', 'walk', 'shopping', 'other'].map(normalizeCategory))
      .toEqual(['food', 'activity', 'culture', 'culture', 'nature', 'nature', 'shopping', 'other'])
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
