import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import type { Trip } from '@/types'
import { dayNumberOf, focusDay, tripDays } from '@/utils/planner'
import { useTripsStore } from '@/stores/trips'

const trip = (activities: Trip['activities'] = []): Trip => ({
  id: 't', destination: 'Paris', code: 'PAR', start: '2027-01-03', end: '2027-01-06', colorIndex: 0, activities, ideas: [], todos: [], createdAt: 1,
})
const a = (id: string, date: string) => ({ id, title: id, date, category: 'other' as const, done: false })

describe('focusDay', () => {
  it('before the trip: first planned day, else the first day, with a countdown', () => {
    expect(focusDay(trip(), '2026-12-14')).toEqual({ phase: 'before', date: '2027-01-03', daysToGo: 20 })
    expect(focusDay(trip([a('x', '2027-01-05'), a('y', '2027-01-04')]), '2026-12-14')).toMatchObject({ phase: 'before', date: '2027-01-04' })
  })
  it('during the trip: today with day number', () => {
    expect(focusDay(trip(), '2027-01-04')).toEqual({ phase: 'during', date: '2027-01-04', dayNumber: 2, dayCount: 4 })
    expect(focusDay(trip(), '2027-01-03')).toMatchObject({ phase: 'during', dayNumber: 1 })
    expect(focusDay(trip(), '2027-01-06')).toMatchObject({ phase: 'during', dayNumber: 4 })
  })
  it('after the trip: last planned day, else the last day', () => {
    expect(focusDay(trip(), '2027-02-01')).toEqual({ phase: 'after', date: '2027-01-06' })
    expect(focusDay(trip([a('x', '2027-01-04')]), '2027-02-01')).toEqual({ phase: 'after', date: '2027-01-04' })
  })
  it('lists the trip days', () => {
    expect(tripDays(trip())).toEqual(['2027-01-03', '2027-01-04', '2027-01-05', '2027-01-06'])
    expect(dayNumberOf(trip(), '2027-01-05')).toBe(3)
  })
})

describe('trips store: updateActivity (used by planner edit / drag)', () => {
  beforeEach(() => { localStorage.clear(); setActivePinia(createPinia()) })
  it('edits fields, clears the time and keeps the date inside the trip', () => {
    const s = useTripsStore()
    const t = s.addTrip({ destination: 'Paris', start: '2027-01-03', end: '2027-01-06', colorIndex: 0 })
    const act = s.addActivity(t.id, { title: ' Louvre ', date: '2027-01-03', time: '10:00', category: 'culture' })!
    s.updateActivity(t.id, act.id, { title: '  Orsay ', time: undefined, date: '2027-02-01' })
    const got = s.byId(t.id)!.activities[0]
    expect(got).toMatchObject({ title: 'Orsay', date: '2027-01-06' })
    expect(got.time).toBeUndefined()
    s.updateActivity(t.id, 'missing', { title: 'x' }) // no throw
  })
  it('idea -> activity -> idea round trip through the store', () => {
    const s = useTripsStore()
    const t = s.addTrip({ destination: 'Paris', start: '2027-01-03', end: '2027-01-06', colorIndex: 0 })
    const idea = s.addIdea(t.id, 'Cruise', 'activity')!
    s.scheduleIdea(t.id, idea.id, '2027-01-04')
    expect(s.byId(t.id)!.ideas).toHaveLength(0)
    expect(s.byId(t.id)!.activities[0]).toMatchObject({ title: 'Cruise', date: '2027-01-04', category: 'activity' })
  })
})
