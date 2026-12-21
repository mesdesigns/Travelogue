import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import type { Trip } from '@/types'
import { dayNumberOf, focusDay, opensInEditMode, tripDays } from '@/utils/planner'
import { useTripsStore } from '@/stores/trips'

const trip = (activities: Trip['activities'] = []): Trip => ({
  id: 't', destination: 'Paris', code: 'PAR', start: '2027-01-03', end: '2027-01-06', colorIndex: 0, activities, ideas: [], todos: [], createdAt: 1,
})
const a = (id: string, date: string) => ({ id, title: id, date, category: 'other' as const, done: false })

describe('opensInEditMode (which mode the Days screen opens in)', () => {
  it('before the trip it opens the editable plan', () => expect(opensInEditMode(trip(), '2026-12-14')).toBe(true))
  it('on the first and last day and in between it opens the calm view', () => {
    for (const day of ['2027-01-03', '2027-01-05', '2027-01-06']) expect(opensInEditMode(trip(), day)).toBe(false)
  })
  it('after the trip it opens the calm view', () => expect(opensInEditMode(trip(), '2027-02-01')).toBe(false))
  it('a trip without dates is still being planned', () => expect(opensInEditMode({ ...trip(), undated: true }, '2027-01-04')).toBe(true))
})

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
    const idea = s.addIdea(t.id, 'Cruise', 'events')!
    s.scheduleIdea(t.id, idea.id, '2027-01-04')
    expect(s.byId(t.id)!.ideas).toHaveLength(0)
    expect(s.byId(t.id)!.activities[0]).toMatchObject({ title: 'Cruise', date: '2027-01-04', category: 'events' })
  })
})

describe('nextActivity (quick info on a trip ticket)', () => {
  const act = (id: string, date: string, time?: string, done = false) => ({ id, title: id, date, time, category: 'other' as const, done })
  const now = { date: '2027-01-04', time: '12:00' }
  it('is the first open activity that is not past, by day then time', async () => {
    const { nextActivity } = await import('@/utils/planner')
    const t = trip([act('past', '2027-01-04', '09:00'), act('later', '2027-01-04', '18:00'), act('tomorrow', '2027-01-05', '08:00'), act('stamped', '2027-01-04', '13:00', true)])
    expect(nextActivity(t, now)?.id).toBe('later')
  })
  it('an activity without a time still counts for the whole of today; stamped and past days never do', async () => {
    const { nextActivity } = await import('@/utils/planner')
    expect(nextActivity(trip([act('open', '2027-01-04')]), now)?.id).toBe('open')
    expect(nextActivity(trip([act('old', '2027-01-03', '10:00'), act('done', '2027-01-05', '10:00', true)]), now)).toBeUndefined()
  })
  it('before the trip it is the first one; an undated trip has no clock, so the first open one in day order', async () => {
    const { nextActivity } = await import('@/utils/planner')
    expect(nextActivity(trip([act('b', '2027-01-05', '10:00'), act('a', '2027-01-04', '23:00')]), { date: '2026-12-21', time: '23:59' })?.id).toBe('a')
    expect(nextActivity({ ...trip([act('b', '2027-01-05'), act('a', '2027-01-03', '23:00')]), undated: true }, now)?.id).toBe('a')
  })
})
