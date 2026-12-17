import type { Activity, Trip } from '@/types'
import { daysBetween, eachDay, fromISO, formatWeekdayDate } from '@/utils/dates'

// ---- stamp-ticket state machine (Figma 246:1832) --------------------------------------------------
// Default -> (tap) Stamp -> Stamp pulse -> Stamp cut -> Stamp gone -> Stamp done.
// Tapping during Stamp/Pulse/Cut, or the inline Undo in Gone, takes it back to Default.
export type StampPhase = 'idle' | 'stamp' | 'pulse' | 'cut' | 'gone' | 'done'

/** Delays (ms) after which each phase advances; durations come from the Figma prototype. */
export const STAMP_STEPS: Record<StampPhase, { next: StampPhase; delay: number } | null> = {
  idle: null,
  stamp: { next: 'pulse', delay: 300 },
  pulse: { next: 'cut', delay: 300 },
  cut: { next: 'gone', delay: 350 },
  gone: { next: 'done', delay: 3000 },
  done: null,
}
/** Time the collapsed "done" ticket takes to fold away before the list drops it. */
export const STAMP_COLLAPSE_MS = 250
/** Ignore a second tap right after stamping so a double tap cannot instantly undo. */
export const STAMP_TAP_GUARD_MS = 450

export const isAnimating = (p: StampPhase) => p === 'stamp' || p === 'pulse' || p === 'cut'

export type TapResult = 'stamp' | 'unstamp' | 'undo' | 'ignore'
/** What a tap on the ticket body does. `done` = the stored state of the activity. */
export function resolveTap(phase: StampPhase, done: boolean, sinceStampMs = Infinity): TapResult {
  if (phase === 'idle') return done ? 'unstamp' : 'stamp'
  if (isAnimating(phase)) return sinceStampMs < STAMP_TAP_GUARD_MS ? 'ignore' : 'undo'
  return 'ignore'
}
/** First phase after a stamp tap. With reduced motion the animation is skipped (straight to the undo bar). */
export const firstPhase = (reducedMotion: boolean): StampPhase => (reducedMotion ? 'gone' : 'stamp')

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

export interface StampDays { today?: DayGroup; earlier: DayGroup[]; upcoming: DayGroup[] }
/** Splits day groups around `today`: today's list, earlier days (newest first) and upcoming days (soonest first). */
export function splitByStampDay(groups: readonly DayGroup[], today: string): StampDays {
  return {
    today: groups.find((g) => g.date === today),
    earlier: groups.filter((g) => g.date < today).reverse(),
    upcoming: groups.filter((g) => g.date > today),
  }
}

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
