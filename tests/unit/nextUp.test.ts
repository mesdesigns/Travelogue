import { describe, expect, it } from 'vitest'
import { directionsUrl } from '@/utils/directions'
import { liveTrip, minutesBefore, minutesUntil, todaysNext } from '@/utils/planner'

describe('directionsUrl', () => {
  it('uses the activity link when it is a map link', () => {
    for (const link of ['https://maps.app.goo.gl/abc', 'https://www.google.com/maps/place/Louvre', 'https://goo.gl/maps/x', 'https://maps.google.de/?q=a', 'https://maps.apple.com/?q=a', 'https://www.openstreetmap.org/#map=1/2/3']) {
      expect(directionsUrl({ title: 'Louvre', link }, 'Paris')).toBe(link)
    }
  })
  it('searches the map by name and destination when there is no map link', () => {
    const search = 'https://www.google.com/maps/search/?api=1&query=Caf%C3%A9%20%26%20bar%2C%20Paris'
    expect(directionsUrl({ title: 'Café & bar' }, 'Paris')).toBe(search)
    // a ticket shop is not a place: never send someone there for directions
    expect(directionsUrl({ title: 'Café & bar', link: 'https://tickets.example.com/maps' }, 'Paris')).toBe(search)
    expect(directionsUrl({ title: 'Café & bar', link: 'javascript:alert(1)' }, 'Paris')).toBe(search)
  })
})

describe('minutesUntil', () => {
  it('counts minutes between two times of the same day', () => {
    expect(minutesUntil('13:00', '12:20')).toBe(40)
    expect(minutesUntil('15:05', '12:00')).toBe(185)
    expect(minutesUntil('12:00', '12:00')).toBe(0)
  })
})

describe('minutesBefore', () => {
  it('steps back within the same day', () => {
    expect(minutesBefore('14:10', 15)).toBe('13:55')
    expect(minutesBefore('00:05', 15)).toBe('00:00')
  })
})

describe('liveTrip and todaysNext', () => {
  const trip = (id: string, start: string, end: string, time?: string) => ({
    id, destination: id, code: id, colorIndex: 0, createdAt: 1, start, end, ideas: [], todos: [],
    activities: time ? [{ id: `${id}a`, title: 'x', date: '2027-01-02', time, category: 'food' as const, done: false }] : [],
  })
  const now = { date: '2027-01-02', time: '12:00' }
  it('picks the running trip whose next activity comes first', () => {
    const trips = [trip('quiet', '2027-01-01', '2027-01-05'), trip('late', '2027-01-01', '2027-01-05', '18:00'), trip('soon', '2027-01-02', '2027-01-03', '13:00'), trip('future', '2027-02-01', '2027-02-02')]
    expect(liveTrip(trips, now)?.id).toBe('soon')
    expect(liveTrip([trips[3]], now)).toBeUndefined()
    expect(liveTrip([{ ...trips[0], undated: true }], now)).toBeUndefined()
  })
  it('only names something of today', () => {
    expect(todaysNext(trip('a', '2027-01-01', '2027-01-05', '11:50'), now)?.id).toBe('aa')
    expect(todaysNext(trip('a', '2027-01-01', '2027-01-05', '11:00'), now)).toBeUndefined()
  })
})
