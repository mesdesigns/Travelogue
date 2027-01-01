import type { Activity, Trip } from '@/types'
import { daysBetween, eachDay } from '@/utils/dates'

export type Period = 'morning' | 'afternoon' | 'evening'
export const PERIODS: readonly Period[] = ['morning', 'afternoon', 'evening']

/** Time -> part of the day. Activities without a time count as morning. */
export function periodOf(time?: string): Period {
  if (!time || !isValidTime(time)) return 'morning'
  const h = Number(time.slice(0, 2))
  return h < 12 ? 'morning' : h < 17 ? 'afternoon' : 'evening'
}

/** Time given to an activity dropped in a period when its own time does not fit. */
export const DEFAULT_PERIOD_TIME: Record<Period, string | undefined> = { morning: undefined, afternoon: '14:00', evening: '19:00' }

export const isValidTime = (t: string): boolean => /^([01]\d|2[0-3]):[0-5]\d$/.test(t)

/** Sort by time; activities without a time come last (same rule as the Stamps tab), ties keep insertion order. */
export function sortActivities(list: Activity[]): Activity[] {
  return list
    .map((a, i) => ({ a, i }))
    .sort((x, y) => (x.a.time ?? '99:99').localeCompare(y.a.time ?? '99:99') || x.i - y.i)
    .map((x) => x.a)
}

export function activitiesOn(trip: Trip, date: string): Activity[] {
  return sortActivities(trip.activities.filter((a) => a.date === date))
}

export function groupByPeriod(list: Activity[]): Record<Period, Activity[]> {
  const out: Record<Period, Activity[]> = { morning: [], afternoon: [], evening: [] }
  for (const a of sortActivities(list)) out[periodOf(a.time)].push(a)
  return out
}

/** "14:05" + hour24=false -> "2:05 pm" (locale aware through Intl). */
export function formatTime(time: string | undefined, hour24: boolean, locale?: string): string {
  if (!time || !isValidTime(time)) return ''
  const [h, m] = time.split(':').map(Number)
  const d = new Date(2000, 0, 1, h, m)
  return new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit', hour12: !hour24 }).format(d)
}

/** 24h parts -> 12h parts and back (for the AM/PM time picker). */
export function to12h(h24: number): { hour: number; pm: boolean } {
  return { hour: h24 % 12 === 0 ? 12 : h24 % 12, pm: h24 >= 12 }
}
export function from12h(hour: number, pm: boolean): number {
  return (hour % 12) + (pm ? 12 : 0)
}
export const pad2 = (n: number) => String(n).padStart(2, '0')

export type TodayFocus =
  | { phase: 'before'; date: string; daysToGo: number }
  | { phase: 'during'; date: string; dayNumber: number; dayCount: number }
  | { phase: 'after'; date: string }

/**
 * Which day Today shows. During the trip: today. Before: the first planned day
 * (or the first trip day). After: the last planned day (or the last trip day).
 */
export function focusDay(trip: Trip, today: string): TodayFocus {
  const planned = [...new Set(trip.activities.map((a) => a.date))].sort()
  if (today < trip.start) return { phase: 'before', date: planned[0] ?? trip.start, daysToGo: daysBetween(today, trip.start) }
  if (today > trip.end) return { phase: 'after', date: planned[planned.length - 1] ?? trip.end }
  return { phase: 'during', date: today, dayNumber: daysBetween(trip.start, today) + 1, dayCount: daysBetween(trip.start, trip.end) + 1 }
}

/** 1-based day number of `date` inside the trip. */
export const dayNumberOf = (trip: Trip, date: string) => daysBetween(trip.start, date) + 1

export const tripDays = (trip: Trip): string[] => eachDay(trip.start, trip.end)

/** Is a drop at (date, period) a real change for this activity? */
export function resolveDrop(a: Pick<Activity, 'date' | 'time'>, date: string, period?: Period): { date: string; time?: string } {
  if (!period || periodOf(a.time) === period) return { date, time: a.time }
  return { date, time: DEFAULT_PERIOD_TIME[period] }
}

/**
 * The next activity still to do: not stamped, and not already past. An activity without a time counts for the whole day.
 * Undated trips have no "now", so it is simply the first open one in day order.
 */
export function nextActivity(trip: Trip, now: { date: string; time: string }): Activity | undefined {
  const open = trip.activities.filter((a) => !a.done)
  const upcoming = trip.undated ? open : open.filter((a) => a.date > now.date || (a.date === now.date && (!a.time || a.time >= now.time)))
  return upcoming
    .map((a, i) => ({ a, i }))
    .sort((x, y) => x.a.date.localeCompare(y.a.date) || (x.a.time ?? '99:99').localeCompare(y.a.time ?? '99:99') || x.i - y.i)[0]?.a
}

/** Minutes from `now` to `time`, both HH:mm on the same day. */
export function minutesUntil(time: string, now: string): number {
  const at = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5))
  return at(time) - at(now)
}

/** An activity stays "next" for this long after its start: running late must not make it vanish. */
export const NEXT_HOLD_MINUTES = 15
/** HH:mm `minutes` earlier on the same day, never before midnight. */
export function minutesBefore(time: string, minutes: number): string {
  const at = Math.max(0, minutesUntil(time, '00:00') - minutes)
  return `${pad2(Math.floor(at / 60))}:${pad2(at % 60)}`
}

/** What is next today (held for NEXT_HOLD_MINUTES after its start); nothing for a trip without dates or a finished day. */
export function todaysNext(trip: Trip, now: { date: string; time: string }): Activity | undefined {
  if (trip.undated) return undefined
  const next = nextActivity(trip, { date: now.date, time: minutesBefore(now.time, NEXT_HOLD_MINUTES) })
  return next?.date === now.date ? next : undefined
}

/** The trip being travelled today. With two at once, the one whose next activity comes first. */
export function liveTrip(trips: Trip[], now: { date: string; time: string }): Trip | undefined {
  const running = trips.filter((tr) => !tr.undated && !tr.booklet && tr.start <= now.date && now.date <= tr.end)
  const due = (tr: Trip) => { const a = todaysNext(tr, now); return a ? (a.time ?? '24:00') : '24:01' }
  return running.sort((a, b) => due(a).localeCompare(due(b)) || a.start.localeCompare(b.start))[0]
}
