import { describe, expect, it } from 'vitest'
import { dueReminders, GRACE_MS, type ReminderSettings } from '@/utils/reminders'
import type { Trip } from '@/types'

const on: ReminderSettings = { enabled: true, dailyStamp: true, tripCountdown: true, endOfDay: true, partner: true, stampTime: '18:00', endOfDayTime: '21:00' }
// Messages are looked up by key; the test only checks the key and the numbers handed to it.
const msg = (key: string, p?: Record<string, unknown>) => `${key}${p ? JSON.stringify(p) : ''}`

function trip(over: Partial<Trip> = {}): Trip {
  return {
    id: 't1', destination: 'Berlin', code: 'BER', start: '2026-12-19', end: '2026-12-22', colorIndex: 0, createdAt: 0,
    activities: [
      { id: 'a', title: 'Museum', date: '2026-12-21', category: 'culture', done: true },
      { id: 'b', title: 'Dinner', date: '2026-12-21', category: 'food', done: false },
    ],
    ideas: [], todos: [], ...over,
  }
}
const at = (iso: string, hm: string) => new Date(`${iso}T${hm}:00`)
const ids = (r: { id: string }[]) => r.map((x) => x.id)

describe('dueReminders', () => {
  it('sends nothing when reminders are off', () => {
    expect(dueReminders([trip()], { ...on, enabled: false }, at('2026-12-21', '18:05'), new Set(), msg)).toEqual([])
  })

  it('daily stamp: at the chosen time on a trip day with activities not yet stamped', () => {
    const r = dueReminders([trip()], on, at('2026-12-21', '18:05'), new Set(), msg)
    expect(ids(r)).toEqual(['stamp:t1:2026-12-21'])
    expect(r[0].body).toContain('"count":1')
  })
  it('daily stamp: not before its time, not when everything is stamped, not on a day without activities', () => {
    expect(dueReminders([trip()], on, at('2026-12-21', '17:59'), new Set(), msg)).toEqual([])
    const allDone = trip({ activities: [{ id: 'a', title: 'Museum', date: '2026-12-21', category: 'culture', done: true }] })
    expect(ids(dueReminders([allDone], { ...on, endOfDay: false }, at('2026-12-21', '18:05'), new Set(), msg))).toEqual([])
    expect(dueReminders([trip({ activities: [] })], on, at('2026-12-21', '18:05'), new Set(), msg)).toEqual([])
  })
  it('does not repeat one that was already sent, and drops one that is long overdue', () => {
    expect(dueReminders([trip()], on, at('2026-12-21', '18:05'), new Set(['stamp:t1:2026-12-21']), msg)).toEqual([])
    const late = new Date(at('2026-12-21', '18:00').getTime() + GRACE_MS + 60_000)
    expect(dueReminders([trip()], { ...on, endOfDay: false }, late, new Set(), msg)).toEqual([])
  })

  it('end of day wrap-up: stamped out of planned for today', () => {
    const r = dueReminders([trip()], { ...on, dailyStamp: false }, at('2026-12-21', '21:10'), new Set(), msg)
    expect(ids(r)).toEqual(['eod:t1:2026-12-21'])
    expect(r[0].body).toContain('"done":1')
    expect(r[0].body).toContain('"total":2')
  })

  it('trip countdown: 7, 3 and 1 days before the start, in the morning', () => {
    const t = trip({ start: '2026-12-28', end: '2026-12-30', activities: [] })
    expect(ids(dueReminders([t], on, at('2026-12-21', '09:05'), new Set(), msg))).toEqual(['count:t1:7'])
    expect(ids(dueReminders([t], on, at('2026-12-25', '09:05'), new Set(), msg))).toEqual(['count:t1:3'])
    expect(ids(dueReminders([t], on, at('2026-12-27', '09:05'), new Set(), msg))).toEqual(['count:t1:1'])
    expect(dueReminders([t], on, at('2026-12-21', '08:55'), new Set(), msg)).toEqual([])
    expect(dueReminders([t], on, at('2026-12-22', '09:05'), new Set(), msg)).toEqual([])
  })

  it('ignores undated trips and concluded booklets', () => {
    const undated = trip({ undated: true, start: '2099-01-01', end: '2099-01-07' })
    const booklet = trip({ booklet: { createdAt: 1 } })
    expect(dueReminders([undated, booklet], on, at('2026-12-21', '18:05'), new Set(), msg)).toEqual([])
  })

  it('each switch turns its own reminder off', () => {
    const now = at('2026-12-21', '21:10')
    expect(dueReminders([trip()], { ...on, endOfDay: false, dailyStamp: false }, now, new Set(), msg)).toEqual([])
  })
})
