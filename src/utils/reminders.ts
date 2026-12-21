import type { Trip } from '@/types'
import { addDays, toISO } from '@/utils/dates'

export interface ReminderSettings {
  enabled: boolean; dailyStamp: boolean; tripCountdown: boolean; endOfDay: boolean; partner: boolean; stampTime: string; endOfDayTime: string
}
export interface Reminder { id: string; title: string; body: string }
type Msg = (key: string, params?: Record<string, unknown>) => string

/** A reminder that was missed (app closed at its time) is still worth showing for this long, then it is dropped as stale. */
export const GRACE_MS = 3 * 60 * 60 * 1000
/** Countdown reminders arrive in the morning, on these days before the trip starts. */
export const COUNTDOWN_TIME = '09:00'
export const COUNTDOWN_DAYS = [7, 3, 1] as const

const at = (iso: string, hm: string) => new Date(`${iso}T${/^\d{2}:\d{2}$/.test(hm) ? hm : '00:00'}:00`).getTime()

/**
 * Reminders that should be on screen right now: their time has passed (by less than GRACE_MS) and they were not sent yet.
 * Pure on purpose: the scheduler only supplies the clock and the list of what it already sent.
 */
export function dueReminders(trips: readonly Trip[], r: ReminderSettings, now: Date, sent: ReadonlySet<string>, t: Msg): Reminder[] {
  if (!r.enabled) return []
  const today = toISO(now)
  const out: Reminder[] = []
  const due = (id: string, iso: string, hm: string) => {
    const when = at(iso, hm)
    return !sent.has(id) && now.getTime() >= when && now.getTime() < when + GRACE_MS
  }
  for (const trip of trips) {
    if (trip.undated || trip.booklet) continue
    const place = trip.destination
    if (today >= trip.start && today <= trip.end) {
      const todays = trip.activities.filter((a) => a.date === today)
      const done = todays.filter((a) => a.done).length
      const left = todays.length - done
      if (r.dailyStamp && left > 0 && due(`stamp:${trip.id}:${today}`, today, r.stampTime)) {
        out.push({ id: `stamp:${trip.id}:${today}`, title: t('reminders.stampTitle', { place }), body: t('reminders.stampBody', { count: left }) })
      }
      if (r.endOfDay && todays.length > 0 && due(`eod:${trip.id}:${today}`, today, r.endOfDayTime)) {
        out.push({ id: `eod:${trip.id}:${today}`, title: t('reminders.eodTitle', { place }), body: t('reminders.eodBody', { done, total: todays.length }) })
      }
    }
    if (r.tripCountdown) {
      for (const n of COUNTDOWN_DAYS) {
        if (trip.start === addDays(today, n) && due(`count:${trip.id}:${n}`, today, COUNTDOWN_TIME)) {
          out.push({ id: `count:${trip.id}:${n}`, title: t('reminders.countTitle', { place }), body: t('reminders.countBody', { count: n }) })
        }
      }
    }
  }
  return out
}
