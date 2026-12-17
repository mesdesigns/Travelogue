import type { Trip } from '@/types'
import { todayISO } from '@/utils/dates'
import { colorKey } from '@/utils/tripColor'

export type WheelSort = 'date' | 'color'

const byStart = (a: Trip, b: Trip) => a.start.localeCompare(b.start) || a.createdAt - b.createdAt

/**
 * Order of the trips on the Home wheel.
 * - date: soonest first.
 * - color: trips of the same colour together (colour means the same place), soonest first inside a group; groups are ordered
 *   by their earliest upcoming trip, and groups with nothing upcoming come last.
 */
export function orderTrips(trips: readonly Trip[], mode: WheelSort, today: string = todayISO()): Trip[] {
  const sorted = [...trips].sort(byStart)
  if (mode === 'date') return sorted
  const groups = new Map<string, Trip[]>()
  for (const tr of sorted) groups.set(colorKey(tr), [...(groups.get(colorKey(tr)) ?? []), tr])
  const rank = (g: Trip[]) => {
    const upcoming = g.find((x) => x.end >= today)
    return upcoming ? { late: 0, start: upcoming.start } : { late: 1, start: g[0].start }
  }
  return [...groups.values()]
    .sort((a, b) => { const ra = rank(a), rb = rank(b); return ra.late - rb.late || ra.start.localeCompare(rb.start) })
    .flat()
}
