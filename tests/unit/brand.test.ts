import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { DEFAULT_BRAND, faviconHref, umbrellaSvg } from '@/utils/brand'
import { useTripsStore } from '@/stores/trips'
import { TRIP_COLORS } from '@/types'

describe('umbrella logo', () => {
  it('is the supplied vector, filled with the given colour', () => {
    const svg = umbrellaSvg('#be123c')
    expect(svg).toContain('viewBox="0 0 32 32"')
    expect(svg).toContain('fill="#be123c"')
    expect(svg).toContain('M25.2,15.9c-.4-5.1')
  })
  it('can sit on a tile for app icons', () => {
    expect(umbrellaSvg('#fff', '#2b241d')).toContain('fill="#2b241d"')
  })
  it('makes a favicon data URL that carries the colour', () => {
    const href = faviconHref('#2a4d8f')
    expect(href.startsWith('data:image/svg+xml,')).toBe(true)
    expect(decodeURIComponent(href)).toContain('#2a4d8f')
  })
})

describe('brand colour follows the soonest trip', () => {
  beforeEach(() => { setActivePinia(createPinia()); localStorage.clear(); vi.useFakeTimers(); vi.setSystemTime(new Date(2027, 0, 10, 12)) })
  afterEach(() => vi.useRealTimers())
  it('is the default colour with no trips', () => {
    expect(useTripsStore().brandColor).toBe(DEFAULT_BRAND)
  })
  it('uses the colour of the trip that is running or starts next, skipping ended and concluded ones', () => {
    const s = useTripsStore()
    s.addTrip({ destination: 'Ended', start: '2027-01-01', end: '2027-01-05', colorIndex: 1 })
    const concluded = s.addTrip({ destination: 'Done', start: '2027-01-12', end: '2027-01-13', colorIndex: 2 })
    concluded.booklet = { createdAt: 1 }
    s.addTrip({ destination: 'Later', start: '2027-03-01', end: '2027-03-05', colorIndex: 4 })
    s.addTrip({ destination: 'Soon', start: '2027-02-01', end: '2027-02-03', colorIndex: 3 })
    expect(s.soonest?.destination).toBe('Soon')
    expect(s.brandColor).toBe(TRIP_COLORS[3])
  })
  it('a trip that is running now beats later ones', () => {
    const s = useTripsStore()
    s.addTrip({ destination: 'Later', start: '2027-03-01', end: '2027-03-05', colorIndex: 4 })
    s.addTrip({ destination: 'Now', start: '2027-01-09', end: '2027-01-12', colorIndex: 0 })
    expect(s.brandColor).toBe(TRIP_COLORS[0])
  })
})
