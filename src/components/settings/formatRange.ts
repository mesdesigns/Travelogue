import { fromISO } from '@/utils/dates'

/** "8–12 Oct 2026", "28 Sep – 2 Oct 2026", "28 Dec 2026 – 3 Jan 2027" (Figma archived-trip-card dates). */
export function formatRange(start: string, end: string, locale = 'en-US'): string {
  const a = fromISO(start), b = fromISO(end)
  const month = (d: Date) => d.toLocaleDateString(locale, { month: 'short' })
  if (start === end) return `${b.getDate()} ${month(b)} ${b.getFullYear()}`
  if (a.getFullYear() !== b.getFullYear()) return `${a.getDate()} ${month(a)} ${a.getFullYear()} – ${b.getDate()} ${month(b)} ${b.getFullYear()}`
  if (a.getMonth() !== b.getMonth()) return `${a.getDate()} ${month(a)} – ${b.getDate()} ${month(b)} ${b.getFullYear()}`
  return `${a.getDate()}–${b.getDate()} ${month(b)} ${b.getFullYear()}`
}
