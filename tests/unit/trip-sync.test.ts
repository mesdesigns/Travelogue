import { beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'

vi.mock('@/services/config', () => ({ cloud: { url: 'https://x.test', anonKey: 'anon', enabled: true } }))
import { syncOnce } from '@/services/sync'
import { signInOrUp } from '@/services/supabase'
import { useTripsStore } from '@/stores/trips'
import { currentSession, installFakeCloud, newDevice } from '../helpers/fakeCloud'

beforeEach(() => { installFakeCloud() })
const tick = (ms = 6) => new Promise((r) => setTimeout(r, ms))

async function phone() { newDevice(); await signInOrUp('me@x.de', 'pw'); return useTripsStore() }
async function tablet() { newDevice(currentSession()); return useTripsStore() }
async function push() { await nextTick(); await tick(); await syncOnce() }

function pastTrip(t: ReturnType<typeof useTripsStore>) {
  const trip = t.addTrip({ destination: 'Lisbon', start: '2026-01-02', end: '2026-01-05', colorIndex: 2, color: '#12ab34' })
  const a = t.addActivity(trip.id, { title: 'Tram 28', category: 'culture', date: '2026-01-02' })!
  t.addActivity(trip.id, { title: 'Fado night', category: 'events', date: '2026-01-03' })
  t.toggleStamp(trip.id, a.id)
  return trip
}

describe('trips, concluding and booklets travel between devices', () => {
  it('a concluded trip arrives as a booklet with its cover, its stamped activities and the leftovers in the pool', async () => {
    const a = await phone()
    const trip = pastTrip(a)
    expect(a.concludeTrip(trip.id, 'data:image/jpeg;base64,AAAA')).toBe(true)
    await push()

    const b = await tablet()
    await syncOnce()
    const got = b.trips.find((x) => x.id === trip.id)!
    expect(got.booklet?.cover).toBe('data:image/jpeg;base64,AAAA')
    expect(got.booklet?.skipped).toBe(1)
    expect(got.activities.map((x) => x.title)).toEqual(['Tram 28'])
    expect(got.color).toBe('#12ab34')
    expect(b.pool.map((x) => x.title)).toEqual(['Fado night'])
  })

  it('bringing a booklet back to life on one device reaches the other', async () => {
    const a = await phone()
    const trip = pastTrip(a); a.concludeTrip(trip.id); await push()
    const b = await tablet(); await syncOnce()
    expect(b.restoreTrip(trip.id)).toBeTruthy()
    await push()
    const again = await tablet(); await syncOnce()
    expect(again.trips.find((x) => x.id === trip.id)?.booklet).toBeUndefined()
  })

  it('a trip deleted on one device is gone on the other and does not come back', async () => {
    const a = await phone()
    const trip = pastTrip(a); await push()
    const b = await tablet(); await syncOnce()
    expect(b.trips.some((x) => x.id === trip.id)).toBe(true)
    b.deleteTrip(trip.id); await push()
    const c = await tablet(); await syncOnce()
    expect(c.trips.some((x) => x.id === trip.id)).toBe(false)
  })
})
