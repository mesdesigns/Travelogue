import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import type { Trip } from '@/types'
import { orderTrips } from '@/utils/tripOrder'
import { useSettingsStore } from '@/stores/settings'

const t = (id: string, start: string, end: string, colorIndex: number): Trip =>
  ({ id, destination: id, code: id.slice(0, 3).toUpperCase(), start, end, colorIndex, activities: [], ideas: [], todos: [], createdAt: 1 })
const TODAY = '2027-03-01'
const ids = (l: Trip[]) => l.map((x) => x.id)

describe('wheel order', () => {
  const list = [
    t('rome-1', '2027-09-01', '2027-09-05', 3), t('oslo', '2027-04-01', '2027-04-04', 1), t('paris-1', '2027-03-10', '2027-03-12', 3),
    t('lisbon', '2027-05-01', '2027-05-03', 7), t('paris-2', '2027-12-01', '2027-12-03', 3), t('old', '2027-02-01', '2027-02-03', 5),
  ]
  it('by date: soonest first, ties kept stable', () => {
    expect(ids(orderTrips(list, 'date', TODAY))).toEqual(['old', 'paris-1', 'oslo', 'lisbon', 'rome-1', 'paris-2'])
  })
  it('by colour: groups ordered by their earliest upcoming trip, each group soonest first, finished-only groups last', () => {
    expect(ids(orderTrips(list, 'color', TODAY))).toEqual(['paris-1', 'rome-1', 'paris-2', 'oslo', 'lisbon', 'old'])
  })
  it('does not change the list it is given', () => {
    const copy = ids(list); orderTrips(list, 'color', TODAY); orderTrips(list, 'date', TODAY)
    expect(ids(list)).toEqual(copy)
  })
  it('handles nothing and one trip', () => {
    expect(orderTrips([], 'color', TODAY)).toEqual([])
    expect(ids(orderTrips([list[0]], 'color', TODAY))).toEqual(['rome-1'])
  })
})

describe('sort choice is remembered', () => {
  beforeEach(() => { setActivePinia(createPinia()); localStorage.clear(); vi.useFakeTimers() })
  afterEach(() => vi.useRealTimers())
  it('defaults to date and persists a change', async () => {
    const s = useSettingsStore()
    expect(s.state.wheelSort).toBe('date')
    s.state.wheelSort = 'color'
    await Promise.resolve()
    expect(JSON.parse(localStorage.getItem('travelogue-v2-settings')!).wheelSort).toBe('color')
    setActivePinia(createPinia())
    expect(useSettingsStore().state.wheelSort).toBe('color')
  })
})
