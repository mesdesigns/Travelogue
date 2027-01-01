import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useTripsStore } from '@/stores/trips'

const PHOTO = 'data:image/jpeg;base64,AAAA'

describe('concluding a trip keeps photos', () => {
  beforeEach(() => { localStorage.clear(); setActivePinia(createPinia()) })

  function setup() {
    const s = useTripsStore()
    const trip = s.addTrip({ destination: 'Lisbon', start: '2026-03-01', end: '2026-03-04', colorIndex: 2 })
    const add = (title: string, extra: object = {}) => s.addActivity(trip.id, { title, category: 'culture', date: '2026-03-02', ...extra })
    add('Castle'); add('Market', { photo: PHOTO }); add('Museum')
    s.toggleStamp(trip.id, trip.activities[0].id)
    return { s, trip }
  }

  it('keeps an unstamped activity with a photo in the booklet, not in the idea drawer', () => {
    const { s, trip } = setup()
    expect(s.concludeTrip(trip.id)).toBe(true)
    expect(trip.activities.map((a) => a.title)).toEqual(['Castle', 'Market'])
    expect(trip.activities[1]).toMatchObject({ photo: PHOTO, done: false })
    expect(s.pool.map((i) => i.title)).toEqual(['Museum'])
    expect(trip.booklet).toMatchObject({ skipped: 1 })
  })

  it('restoring and concluding again keeps the photo and does not double anything in the drawer', () => {
    const { s, trip } = setup()
    s.concludeTrip(trip.id); s.restoreTrip(trip.id); s.concludeTrip(trip.id)
    expect(trip.activities.find((a) => a.title === 'Market')?.photo).toBe(PHOTO)
    expect(s.pool.map((i) => i.title)).toEqual(['Museum'])
  })
})
