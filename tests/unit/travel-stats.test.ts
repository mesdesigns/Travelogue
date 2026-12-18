import { describe, expect, it } from 'vitest'
import { travelStats } from '@/utils/travelStats'
import type { Trip } from '@/types'

const trip = (o: Partial<Trip>): Trip => ({ id: 'x', destination: 'Nowhere', code: 'NOW', start: '2027-01-03', end: '2027-01-05', colorIndex: 0, activities: [], ideas: [], todos: [], createdAt: 1, ...o })
const act = (category: Trip['activities'][number]['category'], done: boolean, photo?: string) => ({ id: Math.random().toString(), title: 'a', date: '2027-01-03', category, done, photo })

describe('travelStats', () => {
  it('is all zeros without trips', () => {
    expect(travelStats([], '2027-02-01')).toEqual({ trips: 0, days: 0, stamped: 0, places: 0, photos: 0, categories: [] })
  })
  it('counts days up to today only, and none for a trip that has not started', () => {
    const t = [trip({ start: '2027-01-03', end: '2027-01-05' }), trip({ start: '2027-03-01', end: '2027-03-09' }), trip({ start: '2027-01-30', end: '2027-02-10' })]
    expect(travelStats(t, '2027-02-01').days).toBe(3 + 0 + 3)
  })
  it('counts stamped activities per tag, most used first, and photos', () => {
    const s = travelStats([trip({ activities: [act('food', true), act('food', true, 'data:image/jpeg;base64,AA'), act('culture', true), act('nature', false, 'data:image/jpeg;base64,AA')] })], '2027-02-01')
    expect(s.stamped).toBe(3)
    expect(s.photos).toBe(2)
    expect(s.categories).toEqual([{ category: 'food', count: 2 }, { category: 'culture', count: 1 }])
  })
  it('counts one place once even when visited twice', () => {
    const s = travelStats([trip({ destination: 'Paris' }), trip({ destination: 'Paris', start: '2028-01-01', end: '2028-01-02' }), trip({ destination: 'Tokyo' })], '2030-01-01')
    expect(s.places).toBe(2)
    expect(s.trips).toBe(3)
  })
})
