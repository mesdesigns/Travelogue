import { describe, expect, it } from 'vitest'
import type { Activity } from '@/types'
import {
  firstPhase, formatDayLabel, groupByDay, ordinalKey, resolveTap, sortActivities, stampProgress,
  STAMP_STEPS, STAMP_TAP_GUARD_MS,
} from '@/utils/stamps'

const act = (id: string, date: string, over: Partial<Activity> = {}): Activity => ({
  id, title: id, date, category: 'food', done: false, ...over,
})

describe('stamp state machine', () => {
  it('walks stamp -> pulse -> cut -> gone -> done with the Figma delays, then stops', () => {
    const seq: string[] = []
    let p: keyof typeof STAMP_STEPS = 'stamp'
    while (STAMP_STEPS[p]) { seq.push(`${p}:${STAMP_STEPS[p]!.delay}`); p = STAMP_STEPS[p]!.next }
    expect(seq).toEqual(['stamp:300', 'pulse:300', 'cut:350', 'gone:3000'])
    expect(p).toBe('done')
    expect(STAMP_STEPS.idle).toBeNull()
  })
  it('stamps an unstamped idle ticket and unstamps a stamped idle one', () => {
    expect(resolveTap('idle', false)).toBe('stamp')
    expect(resolveTap('idle', true)).toBe('unstamp')
  })
  it('ignores a double tap right after stamping, then lets a tap undo while animating', () => {
    expect(resolveTap('stamp', true, STAMP_TAP_GUARD_MS - 1)).toBe('ignore')
    expect(resolveTap('pulse', true, STAMP_TAP_GUARD_MS)).toBe('undo')
    expect(resolveTap('cut', true, 1000)).toBe('undo')
  })
  it('does not react to taps once the ticket is gone or done', () => {
    expect(resolveTap('gone', true, 5000)).toBe('ignore')
    expect(resolveTap('done', true, 5000)).toBe('ignore')
  })
  it('skips the animation with reduced motion', () => {
    expect(firstPhase(true)).toBe('gone')
    expect(firstPhase(false)).toBe('stamp')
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
