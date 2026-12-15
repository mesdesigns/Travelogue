import { describe, expect, it } from 'vitest'
import type { Activity } from '@/types'
import { DEFAULT_PERIOD_TIME, formatTime, from12h, groupByPeriod, isValidTime, periodOf, resolveDrop, sortActivities, to12h } from '@/utils/planner'
import { CATEGORIES } from '@/types'
import { CATEGORY_COLORS, CATEGORY_ICONS } from '@/utils/categories'

const act = (id: string, time?: string, date = '2027-01-03'): Activity => ({ id, title: id, date, time, category: 'other', done: false })

describe('periods', () => {
  it('maps time to part of day; no time counts as morning', () => {
    expect(periodOf(undefined)).toBe('morning')
    expect(periodOf('00:00')).toBe('morning')
    expect(periodOf('11:59')).toBe('morning')
    expect(periodOf('12:00')).toBe('afternoon')
    expect(periodOf('16:59')).toBe('afternoon')
    expect(periodOf('17:00')).toBe('evening')
    expect(periodOf('23:59')).toBe('evening')
    expect(periodOf('garbage')).toBe('morning')
  })
  it('validates HH:mm', () => {
    expect(isValidTime('09:05')).toBe(true)
    for (const bad of ['9:05', '24:00', '12:60', '', '12-30']) expect(isValidTime(bad)).toBe(false)
  })
})

describe('sorting and grouping', () => {
  it('sorts by time, untimed first, stable for ties', () => {
    const out = sortActivities([act('c', '15:00'), act('a'), act('b', '09:00'), act('d'), act('e', '09:00')])
    expect(out.map((x) => x.id)).toEqual(['a', 'd', 'b', 'e', 'c'])
  })
  it('groups into morning/afternoon/evening', () => {
    const g = groupByPeriod([act('x', '19:30'), act('y', '13:00'), act('z', '08:00'), act('n')])
    expect(g.morning.map((a) => a.id)).toEqual(['n', 'z'])
    expect(g.afternoon.map((a) => a.id)).toEqual(['y'])
    expect(g.evening.map((a) => a.id)).toEqual(['x'])
  })
})

describe('time formatting', () => {
  it('formats 12h and 24h', () => {
    expect(formatTime('09:00', false, 'en')).toMatch(/^9:00\s?AM$/i)
    expect(formatTime('19:30', false, 'en')).toMatch(/^7:30\s?PM$/i)
    expect(formatTime('19:30', true, 'en')).toBe('19:30')
    expect(formatTime(undefined, true)).toBe('')
    expect(formatTime('nope', true)).toBe('')
  })
  it('converts 24h <-> 12h round trip for every hour', () => {
    for (let h = 0; h < 24; h++) { const p = to12h(h); expect(from12h(p.hour, p.pm)).toBe(h); expect(p.hour).toBeGreaterThanOrEqual(1); expect(p.hour).toBeLessThanOrEqual(12) }
    expect(to12h(0)).toEqual({ hour: 12, pm: false })
    expect(to12h(12)).toEqual({ hour: 12, pm: true })
  })
})

describe('drop resolution', () => {
  it('keeps the time when it already fits the period or no period is given', () => {
    expect(resolveDrop({ date: 'a', time: '14:00' }, 'b')).toEqual({ date: 'b', time: '14:00' })
    expect(resolveDrop({ date: 'a', time: '14:00' }, 'b', 'afternoon')).toEqual({ date: 'b', time: '14:00' })
  })
  it('gives a default time when moved to another part of the day', () => {
    expect(resolveDrop({ date: 'a', time: '09:00' }, 'b', 'evening')).toEqual({ date: 'b', time: DEFAULT_PERIOD_TIME.evening })
    expect(resolveDrop({ date: 'a', time: '19:00' }, 'b', 'morning')).toEqual({ date: 'b', time: undefined })
  })
})

describe('categories', () => {
  it('has an icon and colour for every category', () => {
    for (const c of CATEGORIES) { expect(CATEGORY_ICONS[c]).toBeTruthy(); expect(CATEGORY_COLORS[c]).toMatch(/^#[0-9a-f]{6}$/) }
  })
})
