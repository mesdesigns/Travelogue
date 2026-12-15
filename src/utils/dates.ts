// Dates are stored as local ISO dates (YYYY-MM-DD) to avoid timezone drift.
export const toISO = (d: Date): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export const fromISO = (s: string): Date => {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export const todayISO = (): string => toISO(new Date())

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
