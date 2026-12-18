import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { DEFAULT_BRAND, FAVICON_HREF, faviconSvg, umbrellaSvg } from '@/utils/brand'
import { useTripsStore } from '@/stores/trips'
import { TRIP_COLORS } from '@/types'

describe('umbrella logo', () => {
  it('is the supplied vector, filled with the given color', () => {
    const svg = umbrellaSvg('#be123c')
    expect(svg).toContain('viewBox="0 0 32 32"')
    expect(svg).toContain('fill="#be123c"')
    expect(svg).toContain('M25.2,15.9c-.4-5.1')
  })
  it('can sit on a tile for app icons', () => {
    expect(umbrellaSvg('#fff', '#2b241d')).toContain('fill="#2b241d"')
  })
  it('favicon is a fixed data URL in the brand colors (brown tile, beige umbrella), independent of any trip', () => {
    expect(FAVICON_HREF.startsWith('data:image/svg+xml,')).toBe(true)
    const svg = decodeURIComponent(FAVICON_HREF.replace('data:image/svg+xml,', ''))
    expect(svg).toBe(faviconSvg())
    expect(svg).toContain('fill="#2b241d"')
    expect(svg).toContain('fill="#e4e0db"')
    expect(svg).not.toContain('prefers-color-scheme')
  })
})

describe('brand color follows the soonest trip', () => {
  beforeEach(() => { setActivePinia(createPinia()); localStorage.clear(); vi.useFakeTimers(); vi.setSystemTime(new Date(2027, 0, 10, 12)) })
  afterEach(() => vi.useRealTimers())
  it('is the default color with no trips', () => {
    expect(useTripsStore().brandColor).toBe(DEFAULT_BRAND)
  })
  it('uses the color of the trip that is running or starts next, skipping ended and concluded ones', () => {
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
