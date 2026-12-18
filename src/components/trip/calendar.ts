// Pure helpers for the date-range calendar and trip form (unit tested in tests/unit/dates-calendar.test.ts).
import type { WeekStart } from '@/types'
import { addDays, daysBetween, fromISO, toISO } from '@/utils/dates'

export interface CalendarCell { iso: string; inMonth: boolean; day: number }
export interface RangeDraft { start: string; end: string; picking: 'start' | 'end' }

const WEEK_START_INDEX: Record<WeekStart, number> = { sunday: 0, monday: 1, saturday: 6 }

/** Weekday indices (0 = Sunday) in display order for the chosen week start. */
export function weekdayOrder(weekStart: WeekStart): number[] {
  const s = WEEK_START_INDEX[weekStart] ?? 1
  return Array.from({ length: 7 }, (_, i) => (s + i) % 7)
}

/** Always six rows of seven cells (so the calendar never changes height between months). month is 0-11. */
export function monthGrid(year: number, month: number, weekStart: WeekStart): CalendarCell[][] {
  const first = new Date(year, month, 1)
  const lead = (first.getDay() - (WEEK_START_INDEX[weekStart] ?? 1) + 7) % 7
  const firstISO = toISO(first)
  const rows: CalendarCell[][] = []
  for (let r = 0; r < 6; r++) {
    const row: CalendarCell[] = []
    for (let c = 0; c < 7; c++) {
      const iso = addDays(firstISO, r * 7 + c - lead)
      const d = fromISO(iso)
      row.push({ iso, inMonth: d.getMonth() === month && d.getFullYear() === year, day: d.getDate() })
    }
    rows.push(row)
  }
  return rows
}

export function shiftMonth(year: number, month: number, delta: number): { year: number; month: number } {
  const d = new Date(year, month + delta, 1)
  return { year: d.getFullYear(), month: d.getMonth() }
}

/**
 * Range selection: the first tap sets a one-day range and waits for the end; the second tap
 * sets the end (or restarts the range when it is before the start). The third tap starts over.
 */
export function pickDate(draft: RangeDraft, iso: string): RangeDraft {
  if (draft.picking === 'end') {
    if (iso < draft.start) return { start: iso, end: iso, picking: 'end' }
    return { start: draft.start, end: iso, picking: 'start' }
  }
  return { start: iso, end: iso, picking: 'end' }
}

export const inRange = (iso: string, start: string, end: string) => iso >= start && iso <= end

export const tripLength = (start: string, end: string) => daysBetween(start, end) + 1

export interface TripFormValues { destination: string; start: string; end: string }
export type TripFormErrors = Partial<Record<'destination' | 'dates', 'destinationRequired' | 'endBeforeStart' | 'datesRequired'>>

export function validateTrip(v: TripFormValues, undated = false): TripFormErrors {
  const errors: TripFormErrors = {}
  if (!v.destination.trim()) errors.destination = 'destinationRequired'
  if (undated) return errors
  if (!v.start || !v.end) errors.dates = 'datesRequired'
  else if (v.end < v.start) errors.dates = 'endBeforeStart'
  return errors
}
