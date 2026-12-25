import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useTripsStore } from '@/stores/trips'
import type { Activity } from '@/types'
import {
  canStampOn, firstPhase, formatDayLabel, groupByDay, ordinalKey, resolveTap, sortActivities, stampProgress,
  STAMP_STEPS, STAMP_TAP_GUARD_MS,
} from '@/utils/stamps'

const act = (id: string, date: string, over: Partial<Activity> = {}): Activity => ({
  id, title: id, date, category: 'food', done: false, ...over,
})

describe('stamp state machine', () => {
  it('walks stamp -> pulse -> idle with the Figma delays, then stops', () => {
    expect(STAMP_STEPS.stamp).toEqual({ next: 'pulse', delay: 300 })
    expect(STAMP_STEPS.pulse).toEqual({ next: 'idle', delay: 350 })
    expect(STAMP_STEPS.idle).toBeNull()
  })
  it('stamps an unstamped idle ticket and unstamps a stamped idle one', () => {
    expect(resolveTap('idle', false)).toBe('stamp')
    expect(resolveTap('idle', true)).toBe('unstamp')
  })
  it('ignores a double tap right after stamping, then lets a tap undo while animating', () => {
    expect(resolveTap('stamp', true, STAMP_TAP_GUARD_MS - 1)).toBe('ignore')
    expect(resolveTap('pulse', true, STAMP_TAP_GUARD_MS)).toBe('undo')
  })
  it('guards the double tap without the animation too (reduced motion)', () => {
    expect(firstPhase(true)).toBe('idle')
    expect(resolveTap('idle', true, STAMP_TAP_GUARD_MS - 1)).toBe('ignore')
    expect(resolveTap('idle', true, STAMP_TAP_GUARD_MS)).toBe('unstamp')
  })
})

describe('grouping and stats', () => {
  it('sorts by time with untimed last and stable otherwise', () => {
    const list = [act('c', 'd'), act('b', 'd', { time: '14:00' }), act('a', 'd', { time: '09:30' }), act('d', 'd')]
    expect(sortActivities(list).map((a) => a.id)).toEqual(['a', 'b', 'c', 'd'])
  })
  it('groups by trip day, numbers days from 1 and skips empty days', () => {
    const groups = groupByDay({ start: '2027-01-03', end: '2027-01-06' }, [
      act('x', '2027-01-05'), act('y', '2027-01-03'), act('z', '2027-01-05', { time: '08:00' }), act('out', '2027-02-01'),
    ])
    expect(groups.map((g) => [g.date, g.dayNumber, g.activities.map((a) => a.id)])).toEqual([
      ['2027-01-03', 1, ['y']],
      ['2027-01-05', 3, ['z', 'x']],
    ])
  })
  it('computes progress', () => {
    expect(stampProgress([])).toEqual({ done: 0, total: 0, skipped: 0, ratio: 0 })
    expect(stampProgress([act('a', 'd', { done: true }), act('b', 'd'), act('c', 'd', { done: true }), act('d', 'd')]))
      .toEqual({ done: 2, total: 4, skipped: 2, ratio: 0.5 })
  })
  it('picks English ordinal suffix keys', () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 101].map(ordinalKey))
      .toEqual(['one', 'two', 'few', 'other', 'other', 'other', 'other', 'one', 'two', 'few', 'one'])
  })
  it('formats the day label as "Sunday, 3 January"', () => {
    expect(formatDayLabel('2027-01-03', 'en-GB')).toBe('Sunday, 3 January')
  })
})

describe('stamping only happens on or after the day', () => {
  it('allows today and earlier days, never later ones', () => {
    expect(canStampOn('2027-01-03', '2027-01-04')).toBe(true)
    expect(canStampOn('2027-01-04', '2027-01-04')).toBe(true)
    expect(canStampOn('2027-01-05', '2027-01-04')).toBe(false)
  })
})

describe('the store refuses to stamp a future day', () => {
  beforeEach(() => { setActivePinia(createPinia()); localStorage.clear(); vi.useFakeTimers(); vi.setSystemTime(new Date(2027, 0, 4, 12)) })
  afterEach(() => vi.useRealTimers())
  const make = () => {
    const store = useTripsStore()
    const trip = store.addTrip({ destination: 'Paris', start: '2027-01-03', end: '2027-01-06', colorIndex: 0 })
    const past = store.addActivity(trip.id, { title: 'past', date: '2027-01-03', category: 'food' })!
    const now = store.addActivity(trip.id, { title: 'now', date: '2027-01-04', category: 'food' })!
    const later = store.addActivity(trip.id, { title: 'later', date: '2027-01-05', category: 'food' })!
    return { store, trip, past, now, later }
  }
  it('stamps today and earlier days', () => {
    const { store, trip, past, now } = make()
    expect(store.toggleStamp(trip.id, past.id)).toBe(true)
    expect(store.toggleStamp(trip.id, now.id)).toBe(true)
    expect([past.done, now.done]).toEqual([true, true])
  })
  it('does not stamp a later day, and leaves it unstamped', () => {
    const { store, trip, later } = make()
    expect(store.toggleStamp(trip.id, later.id)).toBe(false)
    expect(later.done).toBe(false)
  })
  it('still lets an already-stamped future activity be un-stamped', () => {
    const { store, trip, later } = make()
    later.done = true
    expect(store.toggleStamp(trip.id, later.id)).toBe(true)
    expect(later.done).toBe(false)
  })
})
