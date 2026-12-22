import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { nextTick } from 'vue'
import { useTripsStore } from '@/stores/trips'
import { loadJSON, STORAGE_KEYS } from '@/utils/storage'

const BROKEN = '{"version":1,"trips":[{"id":"t1","destination":"Lisbon","acti' // cut off, e.g. a half-written save

describe('unreadable saved data is never overwritten', () => {
  beforeEach(() => { localStorage.clear(); setActivePinia(createPinia()) })

  it('keeps a copy of an unreadable value before the store saves over it', async () => {
    localStorage.setItem(STORAGE_KEYS.trips, BROKEN)
    const trips = useTripsStore()
    trips.pool.push({ id: 'p1' } as any) // any change makes the store save
    await nextTick()
    expect(localStorage.getItem(STORAGE_KEYS.trips)).not.toBe(BROKEN) // the empty state replaced it...
    expect(localStorage.getItem(STORAGE_KEYS.trips + '-unreadable')).toBe(BROKEN) // ...but the original survives
  })

  it('does not replace an earlier kept copy with a later unreadable value', () => {
    localStorage.setItem(STORAGE_KEYS.trips, BROKEN)
    loadJSON(STORAGE_KEYS.trips, null)
    localStorage.setItem(STORAGE_KEYS.trips, 'garbage')
    loadJSON(STORAGE_KEYS.trips, null)
    expect(localStorage.getItem(STORAGE_KEYS.trips + '-unreadable')).toBe(BROKEN)
  })

  it('leaves valid and missing values alone', () => {
    expect(loadJSON('travelogue-v2-x', 5)).toBe(5)
    localStorage.setItem('travelogue-v2-x', '{"a":1}')
    expect(loadJSON('travelogue-v2-x', null)).toEqual({ a: 1 })
    expect(localStorage.getItem('travelogue-v2-x-unreadable')).toBeNull()
  })
})
