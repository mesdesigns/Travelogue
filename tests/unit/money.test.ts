import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { nextTick } from 'vue'
import { useTripsStore } from '@/stores/trips'
import { CURRENCIES, currencyForDestination, formatPrice, formatTotal, parsePrice, priceFields, tripCurrency } from '@/utils/money'
import { PLACE_NAMES } from '@/utils/places'
import { buildBackup, parseBackup, serializeBackup } from '@/utils/backup'
import { parseSnapshot } from '@/utils/syncMerge'
import { STORAGE_KEYS } from '@/utils/storage'

describe('currency of a destination', () => {
  it.each([
    ['Germany', 'EUR'], ['München', 'EUR'], ['Weekend in Tokyo 2027', 'JPY'], ['London', 'GBP'], ['New York', 'USD'], ['Zürich', 'CHF'],
    ['Santiago de Compostela', 'EUR'], ['Santiago', 'CLP'], ['Long Island', 'USD'], ['Iceland', 'ISK'], ['Hong Kong', 'HKD'], ['Sydney', 'AUD'],
  ])('%s -> %s', (place, code) => expect(currencyForDestination(place)).toBe(code))
  it('knows every place the travel map knows', () => {
    expect(PLACE_NAMES.filter((n) => !currencyForDestination(n))).toEqual([])
  })
  it('every listed currency can be formatted', () => {
    for (const c of CURRENCIES) expect(formatPrice({ price: 5, currency: c }, 'en')).not.toBe('')
  })
  it('an unknown place takes the last currency used on the trip, else euro', () => {
    expect(tripCurrency({ destination: 'Nowhereville', activities: [] })).toBe('EUR')
    expect(tripCurrency({ destination: 'Nowhereville', activities: [{ currency: 'JPY' }, {}] })).toBe('JPY')
  })
})

describe('totals', () => {
  it('adds per currency without converting or float drift', () => {
    expect(formatTotal([{ price: 0.1, currency: 'EUR' }, { price: 0.2, currency: 'EUR' }, { price: 1200, currency: 'JPY' }, {}], 'en')).toBe('€0.30 + ¥1,200')
    expect(formatTotal([{}], 'en')).toBe('')
  })
})

describe('typed amounts', () => {
  it.each([
    ['12', 12], ['12,50', 12.5], ['12.5', 12.5], ['1,200', 1200], ['1.200,50', 1200.5], ['1,200.50', 1200.5], ['¥1,200', 1200], ['€ 9', 9], ['1 500 000', 1500000], ['0', 0], ['0.125', 0.13], ['', null], ['  ', null],
  ])('%j -> %s', (input, out) => expect(parsePrice(input as string)).toBe(out))
  it.each(['abc', '-5', '12 euro', '€', '.'])('%j is refused', (input) => expect(parsePrice(input)).toBeNaN())
  it('formats, and shows nothing without a price', () => {
    expect(formatPrice({ price: 12.5, currency: 'EUR' }, 'en')).toBe('€12.50')
    expect(formatPrice({ price: 1200, currency: 'JPY' }, 'en')).toBe('¥1,200')
    expect(formatPrice({}, 'en')).toBe('')
    expect(priceFields({ price: -1, currency: 'EUR' })).toEqual({})
    expect(priceFields({ price: 3, currency: 'euro' })).toEqual({})
  })
})

describe('prices are kept', () => {
  beforeEach(() => { localStorage.clear(); setActivePinia(createPinia()) })
  // A trip as the app saved it before prices existed.
  const old = {
    id: 't1', destination: 'Tokyo', code: 'TOK', start: '2026-01-01', end: '2026-01-03', colorIndex: 0, createdAt: 1,
    activities: [{ id: 'a1', title: 'Sushi', date: '2026-01-02', time: '12:00', category: 'food' as const, done: false }],
    ideas: [{ id: 'i1', title: 'Shrine', category: 'culture' as const }], todos: [],
  }
  const priced = { ...old, activities: [{ ...old.activities[0], price: 3000, currency: 'JPY' }], ideas: [{ ...old.ideas[0], price: 500, currency: 'JPY' }] }

  it('old saved data loads unchanged and gets no price', async () => {
    localStorage.setItem(STORAGE_KEYS.trips, JSON.stringify({ version: 1, trips: [old], selectedId: 't1' }))
    const store = useTripsStore()
    expect(store.trips[0].activities).toEqual(old.activities)
    expect(store.trips[0].ideas).toEqual(old.ideas)
    store.select('t1'); await nextTick()
    const back = parseBackup(serializeBackup(buildBackup([old as never], {})))
    expect(back.ok && back.data.trips[0].activities).toEqual(old.activities)
  })
  it('through backup files and sync', () => {
    const pool = [{ ...priced.ideas[0], colorIndex: 0, from: 'Tokyo 2026' }]
    const back = parseBackup(serializeBackup(buildBackup([priced as never], {}, new Date(), pool)))
    if (!back.ok) throw new Error(back.error)
    expect(back.data.trips[0].activities[0]).toMatchObject({ price: 3000, currency: 'JPY' })
    expect(back.data.trips[0].ideas[0]).toMatchObject({ price: 500, currency: 'JPY' })
    expect(back.data.pool[0]).toMatchObject({ price: 500, currency: 'JPY' })
    expect(parseSnapshot({ trips: [priced], pool }).trips[0].activities[0]).toMatchObject({ price: 3000, currency: 'JPY' })
  })
  it('when a concluded trip sends its leftovers to the pool', () => {
    localStorage.setItem(STORAGE_KEYS.trips, JSON.stringify({ version: 1, trips: [priced], selectedId: 't1' }))
    const store = useTripsStore()
    expect(store.concludeTrip('t1')).toBe(true)
    expect(store.pool.map((i) => [i.title, i.price, i.currency])).toEqual([['Sushi', 3000, 'JPY'], ['Shrine', 500, 'JPY']])
  })
})
