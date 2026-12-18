// Dates are stored as local ISO dates (YYYY-MM-DD) to avoid timezone drift.
export const toISO = (d: Date): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export const fromISO = (s: string): Date => {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export const todayISO = (): string => toISO(new Date())

/** Trips without dates keep this placeholder week (far in the future: never ongoing, never stampable or concludable until real dates are set). */
export const UNDATED_START = '2099-01-01'
export const UNDATED_END = '2099-01-07'

/** "6 January": day then month, like the ranges elsewhere in the app. */
export function formatDayMonth(iso: string, locale?: string): string {
  const d = fromISO(iso)
  return `${new Intl.DateTimeFormat(locale, { day: 'numeric' }).format(d)} ${new Intl.DateTimeFormat(locale, { month: 'long' }).format(d)}`
}

/** "Sunday, 3 January": the one long date format used on every screen (day before month, whatever the device region). */
export function formatWeekdayDate(iso: string, locale?: string): string {
  if (!locale || locale === 'en') locale = 'en-GB'
  const d = fromISO(iso)
  const weekday = new Intl.DateTimeFormat(locale, { weekday: 'long' }).format(d)
  const rest = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long' }).format(d)
  return `${weekday}, ${rest}`
}

/** A trip can be concluded once its dates are over: from the day after the last day. */
export const canConclude = (trip: { end: string; undated?: boolean }, today: string = todayISO()): boolean => !trip.undated && today > trip.end

export const addDays = (iso: string, n: number): string => {
  const d = fromISO(iso)
  d.setDate(d.getDate() + n)
  return toISO(d)
}

export const daysBetween = (a: string, b: string): number =>
  Math.round((fromISO(b).getTime() - fromISO(a).getTime()) / 86_400_000)

export const eachDay = (start: string, end: string): string[] => {
  const out: string[] = []
  for (let i = 0, n = daysBetween(start, end); i <= n; i++) out.push(addDays(start, i))
  return out
}

/** With the year, so trips to the same place in one year (or across New Year) can be told apart:
 *  "3–5 Jan 2027", "28 Dec 2026 – 3 Jan 2027", "3 Jan 2027". */
export function formatRangeWithYear(start: string, end: string, locale?: string): string {
  const a = fromISO(start)
  const b = fromISO(end)
  const full = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric' })
  if (start === end) return full.format(a)
  if (a.getFullYear() !== b.getFullYear()) return `${full.format(a)} – ${full.format(b)}`
  return `${formatRange(start, end, locale)} ${b.getFullYear()}`
}

/** "19–22 Dec", "28 Dec – 3 Jan", "3 Jan" */
export function formatRange(start: string, end: string, locale?: string): string {
  const a = fromISO(start)
  const b = fromISO(end)
  const day = new Intl.DateTimeFormat(locale, { day: 'numeric' })
  const mon = new Intl.DateTimeFormat(locale, { month: 'short' })
  if (start === end) return `${day.format(a)} ${mon.format(a)}`
  if (a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear())
    return `${day.format(a)}–${day.format(b)} ${mon.format(b)}`
  return `${day.format(a)} ${mon.format(a)} – ${day.format(b)} ${mon.format(b)}`
}
