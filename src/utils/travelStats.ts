import { CATEGORIES, type Category, type Trip } from '@/types'
import { daysBetween } from '@/utils/dates'
import { tripPlace } from '@/utils/places'

// Numbers for the "Your travels" card on the You page. Everything is counted from what is stored on this device:
// live trips and booklets together. Nothing here is invented: no trips, no numbers.
export interface TravelStats {
  trips: number
  /** Days spent travelling: trip days up to today (a trip that has not started adds none). */
  days: number
  /** Stamped activities. */
  stamped: number
  /** Different places (a trip's pin, rounded to about 100 km so two trips to one city count once). */
  places: number
  /** Activities that have a photo. */
  photos: number
  /** Stamped activities per tag, most used first; tags with none are left out. */
  categories: { category: Category; count: number }[]
}

export function travelStats(trips: readonly Trip[], today: string): TravelStats {
  let days = 0, stamped = 0, photos = 0
  const places = new Set<string>()
  const perCategory = new Map<Category, number>()
  for (const t of trips) {
    if (t.start <= today) days += daysBetween(t.start, t.end < today ? t.end : today) + 1
    const p = tripPlace(t)
    if (p) places.add(`${Math.round(p.lat)}|${Math.round(p.lon)}`)
    for (const a of t.activities) {
      if (a.photo) photos++
      if (!a.done) continue
      stamped++
      perCategory.set(a.category, (perCategory.get(a.category) ?? 0) + 1)
    }
  }
  const categories = CATEGORIES.filter((c) => perCategory.has(c))
    .map((category) => ({ category, count: perCategory.get(category)! }))
    .sort((a, b) => b.count - a.count)
  return { trips: trips.length, days, stamped, places: places.size, photos, categories }
}
