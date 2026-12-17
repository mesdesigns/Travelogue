import { describe, expect, it } from 'vitest'
import { inRange, monthGrid, pickDate, shiftMonth, tripLength, validateTrip, weekdayOrder } from '@/components/trip/calendar'

describe('weekdayOrder', () => {
  it('starts on the chosen day', () => {
    expect(weekdayOrder('monday')).toEqual([1, 2, 3, 4, 5, 6, 0])
    expect(weekdayOrder('sunday')).toEqual([0, 1, 2, 3, 4, 5, 6])
    expect(weekdayOrder('saturday')).toEqual([6, 0, 1, 2, 3, 4, 5])
  })
})

describe('monthGrid', () => {
  it('has 6x7 cells and Sep 2025 (starts on Monday) begins on the 1st with monday start', () => {
    const g = monthGrid(2025, 8, 'monday')
    expect(g).toHaveLength(6)
    g.forEach((r) => expect(r).toHaveLength(7))
    expect(g[0][0]).toMatchObject({ iso: '2025-09-01', inMonth: true })
    expect(g[4][1]).toMatchObject({ iso: '2025-09-30', inMonth: true })
    expect(g[4][2]).toMatchObject({ iso: '2025-10-01', inMonth: false })
  })
  it('sunday start pads with the previous month', () => {
    const g = monthGrid(2025, 8, 'sunday')
    expect(g[0][0]).toMatchObject({ iso: '2025-08-31', inMonth: false })
    expect(g[0][1]).toMatchObject({ iso: '2025-09-01', inMonth: true })
  })
  it('handles leap day', () => {
    const cells = monthGrid(2024, 1, 'monday').flat().filter((c) => c.inMonth)
    expect(cells).toHaveLength(29)
  })
})

describe('shiftMonth', () => {
  it('wraps years', () => {
    expect(shiftMonth(2025, 11, 1)).toEqual({ year: 2026, month: 0 })
    expect(shiftMonth(2025, 0, -1)).toEqual({ year: 2024, month: 11 })
  })
})

describe('pickDate', () => {
  it('selects start then end', () => {
    let d = pickDate({ start: '2025-09-01', end: '2025-09-03', picking: 'start' }, '2025-09-09')
    expect(d).toEqual({ start: '2025-09-09', end: '2025-09-09', picking: 'end' })
    d = pickDate(d, '2025-09-13')
    expect(d).toEqual({ start: '2025-09-09', end: '2025-09-13', picking: 'start' })
  })
  it('restarts when the end is before the start', () => {
    const d = pickDate({ start: '2025-09-09', end: '2025-09-09', picking: 'end' }, '2025-09-02')
    expect(d).toEqual({ start: '2025-09-02', end: '2025-09-02', picking: 'end' })
  })
  it('allows a one-day trip', () => {
    const d = pickDate({ start: '2025-09-09', end: '2025-09-09', picking: 'end' }, '2025-09-09')
    expect(d.end).toBe('2025-09-09')
  })
})

describe('range helpers', () => {
  it('inRange / tripLength', () => {
    expect(inRange('2025-09-10', '2025-09-09', '2025-09-13')).toBe(true)
    expect(inRange('2025-09-14', '2025-09-09', '2025-09-13')).toBe(false)
    expect(tripLength('2025-09-09', '2025-09-13')).toBe(5)
    expect(tripLength('2025-12-30', '2026-01-02')).toBe(4)
  })
})

describe('validateTrip', () => {
  it('requires a destination', () => {
    expect(validateTrip({ destination: '  ', start: '2025-01-01', end: '2025-01-02' })).toEqual({ destination: 'destinationRequired' })
  })
  it('rejects end before start', () => {
    expect(validateTrip({ destination: 'Rome', start: '2025-01-03', end: '2025-01-02' })).toEqual({ dates: 'endBeforeStart' })
  })
  it('accepts valid input', () => {
    expect(validateTrip({ destination: 'Rome', start: '2025-01-01', end: '2025-01-01' })).toEqual({})
  })
})

import { formatRangeWithYear } from '@/utils/dates'
describe('formatRangeWithYear', () => {
  it('adds the year so two trips in one year can be told apart', () => {
    expect(formatRangeWithYear('2027-01-03', '2027-01-05', 'en-GB')).toBe('3–5 Jan 2027')
    expect(formatRangeWithYear('2027-01-28', '2027-02-03', 'en-GB')).toBe('28 Jan – 3 Feb 2027')
    expect(formatRangeWithYear('2027-01-03', '2027-01-03', 'en-GB')).toBe('3 Jan 2027')
  })
  it('spells out both years when a trip crosses New Year', () => {
    expect(formatRangeWithYear('2026-12-28', '2027-01-03', 'en-GB')).toBe('28 Dec 2026 – 3 Jan 2027')
  })
})
