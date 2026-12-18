import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { canConclude, UNDATED_START } from '@/utils/dates'
import { validateTrip } from '@/components/trip/calendar'
import { useTripsStore } from '@/stores/trips'

describe('trips without dates', () => {
  beforeEach(() => { setActivePinia(createPinia()); localStorage.clear() })

  it('the form accepts a missing date range only when undated', () => {
    expect(validateTrip({ destination: 'Rome', start: '', end: '' }).dates).toBe('datesRequired')
    expect(validateTrip({ destination: 'Rome', start: '', end: '' }, true)).toEqual({})
    expect(validateTrip({ destination: '', start: '', end: '' }, true).destination).toBe('destinationRequired')
  })

  it('creates an undated trip that cannot be concluded', () => {
    const s = useTripsStore()
    const t = s.addTrip({ destination: 'Rome', undated: true, colorIndex: 0 })
    expect(t.undated).toBe(true)
    expect(t.start).toBe(UNDATED_START)
    expect(canConclude(t, '2200-01-01')).toBe(false)
  })

  it('setting dates later maps day N to day N and clears the flag', () => {
    const s = useTripsStore()
    const t = s.addTrip({ destination: 'Rome', undated: true, colorIndex: 0 })
    s.addActivity(t.id, { title: 'Colosseum', category: 'other', date: '2099-01-03' })
    s.updateTrip(t.id, { start: '2027-05-10', end: '2027-05-16' })
    expect(t.undated).toBeUndefined()
    expect(t.activities[0].date).toBe('2027-05-12')
  })
})

describe('accommodation link', () => {
  beforeEach(() => { setActivePinia(createPinia()); localStorage.clear() })
  it('is stored on add, can be changed and cleared', () => {
    const s = useTripsStore()
    const t = s.addTrip({ destination: 'Rome', start: '2027-05-10', end: '2027-05-12', accommodationLink: 'https://booking.com/x', colorIndex: 0 })
    expect(t.accommodationLink).toBe('https://booking.com/x')
    s.updateTrip(t.id, { accommodationLink: undefined })
    expect(t.accommodationLink).toBeUndefined()
  })
})
