import type { Activity, Trip } from '@/types'
import { daysBetween, eachDay, fromISO, formatWeekdayDate } from '@/utils/dates'

// ---- stamp-ticket state machine (Figma 246:1832) --------------------------------------------------
// Default -> (tap) Stamp -> Stamp pulse -> Default with the stamp on. Tapping during Stamp/Pulse takes it back.
export type StampPhase = 'idle' | 'stamp' | 'pulse'

/** Delays (ms) after which each phase advances; durations come from the Figma prototype. */
export const STAMP_STEPS: Record<StampPhase, { next: StampPhase; delay: number } | null> = {
  idle: null,
  stamp: { next: 'pulse', delay: 300 },
  pulse: { next: 'idle', delay: 350 },
}
/** Ignore a second tap right after stamping so a double tap cannot instantly undo. */
export const STAMP_TAP_GUARD_MS = 450

export const isAnimating = (p: StampPhase) => p !== 'idle'

export type TapResult = 'stamp' | 'unstamp' | 'undo' | 'ignore'
/** What a tap on the ticket does. `done` = the stored state of the activity. */
export function resolveTap(phase: StampPhase, done: boolean, sinceStampMs = Infinity): TapResult {
  if (done && sinceStampMs < STAMP_TAP_GUARD_MS) return 'ignore'
  if (isAnimating(phase)) return 'undo'
  return done ? 'unstamp' : 'stamp'
}
/** First phase after a stamp tap. With reduced motion there is no animation. */
export const firstPhase = (reducedMotion: boolean): StampPhase => (reducedMotion ? 'idle' : 'stamp')

// ---- grouping / stats -----------------------------------------------------------------------------
export interface DayGroup { date: string; dayNumber: number; activities: Activity[] }

/** Activities sorted by time (untimed last), keeping insertion order otherwise. */
export function sortActivities(list: readonly Activity[]): Activity[] {
  return list
    .map((a, i) => ({ a, i }))
    .sort((x, y) => (x.a.time ?? '99:99').localeCompare(y.a.time ?? '99:99') || x.i - y.i)
    .map((x) => x.a)
}

/** Group activities by trip day (only days that have at least one), in date order. */
export function groupByDay(trip: Pick<Trip, 'start' | 'end'>, activities: readonly Activity[]): DayGroup[] {
  const out: DayGroup[] = []
  for (const date of eachDay(trip.start, trip.end)) {
    const list = sortActivities(activities.filter((a) => a.date === date))
    if (list.length) out.push({ date, dayNumber: daysBetween(trip.start, date) + 1, activities: list })
  }
  return out
}

/** A day can be stamped from the day itself onwards (dates are YYYY-MM-DD, so string order is date order). */
export const canStampOn = (date: string, today: string): boolean => date <= today

/** What survives concluding a trip: stamped activities, and any with a photo (a photo is never thrown away). `hasPhotos`: pictures in the photo store. */
export const keptInBooklet = (a: Activity, hasPhotos = false): boolean => a.done || !!a.photo || hasPhotos

export function stampProgress(activities: readonly Activity[]) {
  const total = activities.length
  const done = activities.filter((a) => a.done).length
  return { done, total, skipped: total - done, ratio: total ? done / total : 0 }
}

/** "one" | "two" | "few" | "other" for English ordinal suffixes (1st, 2nd, 3rd, 4th). */
export function ordinalKey(n: number): 'one' | 'two' | 'few' | 'other' {
  const rule = new Intl.PluralRules('en', { type: 'ordinal' }).select(n)
  return rule === 'one' || rule === 'two' || rule === 'few' ? rule : 'other'
}

/** "Sunday, 3 January" */
export const formatDayLabel = formatWeekdayDate
