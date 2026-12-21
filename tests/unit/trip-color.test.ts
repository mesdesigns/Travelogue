import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { TRIP_COLORS } from '@/types'
import { colorFields, hexToHsl, hslToHex, isUsableColor, nearestPreset, normalizeHex, sameColor, tripColor, usableColor } from '@/utils/tripColor'
import { contrast } from '@/utils/brand'
import { orderTrips } from '@/utils/tripOrder'
import { parseBackup } from '@/utils/backup'
import { useTripsStore } from '@/stores/trips'

describe('color helpers', () => {
  it('reads hex colors in any spelling and rejects the rest', () => {
    expect(['#ABC', 'abc', '#a1B2c3', ' #123456 '].map(normalizeHex)).toEqual(['#aabbcc', '#aabbcc', '#a1b2c3', '#123456'])
    expect([normalizeHex('#12345'), normalizeHex('red'), normalizeHex(7), normalizeHex(undefined), normalizeHex('#gggggg')]).toEqual([null, null, null, null, null])
  })
  it('converts between hex and hsl without drifting', () => {
    for (const c of [...TRIP_COLORS, '#000000', '#ffffff', '#12ab34']) {
      const { h, s, l } = hexToHsl(c)
      const back = hslToHex(h, s, l)
      const d = [1, 3, 5].map((i) => Math.abs(parseInt(c.slice(i, i + 2), 16) - parseInt(back.slice(i, i + 2), 16)))
      expect(Math.max(...d)).toBeLessThanOrEqual(1)
    }
  })
  it('a preset stays a plain index; anything else is custom and keeps its nearest preset', () => {
    expect(colorFields(TRIP_COLORS[3])).toEqual({ colorIndex: 3 })
    expect(colorFields('#2A4D8F')).toEqual({ colorIndex: 3 })
    expect(colorFields('#2b4e90')).toEqual({ colorIndex: 3, color: '#2b4e90' })
    expect(nearestPreset('#ff0000')).toBe(0)
  })
  it('nearestPreset matches by how a color looks, not by raw RGB distance', () => {
    expect(nearestPreset('#3b82f6')).toBe(3) // bright blue: the blue preset, not the teal one
    expect(nearestPreset('#f5d142')).toBe(2) // yellow: not pink
    expect(nearestPreset('#9370db')).toBe(4) // lavender: the purple preset, not pink
    expect(nearestPreset('#d2b48c')).toBe(6) // tan
    for (const [i, c] of TRIP_COLORS.entries()) expect(nearestPreset(c)).toBe(i)
  })
  it('a custom color wins over the index, and a damaged one falls back to the preset', () => {
    expect(tripColor({ colorIndex: 0, color: '#12ab34' })).toBe('#12ab34')
    expect(tripColor({ colorIndex: 2, color: 'nonsense' })).toBe(TRIP_COLORS[2])
    expect(tripColor({ colorIndex: 9 })).toBe(TRIP_COLORS[1])
  })
  it('every preset is usable and usableColor makes any color readable with white or dark text', () => {
    for (const c of TRIP_COLORS) expect(isUsableColor(c)).toBe(true)
    for (let h = 0; h < 360; h += 15) for (const s of [0, 0.3, 0.7, 1]) for (const l of [0.05, 0.2, 0.35, 0.5, 0.65, 0.8, 0.95]) {
      const u = usableColor(hslToHex(h, s, l))
      expect(Math.max(contrast('#ffffff', u), contrast('#2b241d', u)), `${h} ${s} ${l}`).toBeGreaterThanOrEqual(4.5)
    }
  })
  it('does not touch a color that already reads', () => { expect(usableColor('#12ab34')).toBe(isUsableColor('#12ab34') ? '#12ab34' : usableColor('#12ab34')); expect(usableColor('#be123c')).toBe('#be123c') })
})

describe('custom colors in trips', () => {
  beforeEach(() => { setActivePinia(createPinia()); localStorage.clear(); vi.useFakeTimers(); vi.setSystemTime(new Date(2027, 0, 10, 12)) })
  afterEach(() => vi.useRealTimers())
  const input = { start: '2027-09-01', end: '2027-09-03' }

  it('a trip can be created and recolored with a custom color', () => {
    const s = useTripsStore()
    const t = s.addTrip({ destination: 'Rome', ...input, colorIndex: 0, color: '#12ab34' })
    expect(t.color).toBe('#12ab34')
    s.updateTrip(t.id, { color: '#2A4D8F' })
    expect(s.byId(t.id)).toMatchObject({ colorIndex: 3, color: undefined })
    s.updateTrip(t.id, { colorIndex: 5 })
    expect(tripColor(s.byId(t.id)!)).toBe(TRIP_COLORS[5])
  })
  it('"same color" means the real color: the idea pool only follows trips of an identical custom color', () => {
    const s = useTripsStore()
    const paris = s.addTrip({ destination: 'Paris', start: '2027-01-03', end: '2027-01-05', colorIndex: 0, color: '#12ab34' })
    s.addIdea(paris.id, 'Picnic', 'food')
    s.concludeTrip(paris.id)
    expect(s.pool).toHaveLength(1)
    expect(s.pool[0]).toMatchObject({ colorIndex: nearestPreset('#12ab34'), color: '#12ab34' })
    const otherGreen = s.addTrip({ destination: 'Lyon', ...input, colorIndex: 0, color: '#12ab35' }) // nearly the same, but not the same
    expect(otherGreen.ideas).toHaveLength(0)
    expect(s.pool).toHaveLength(1)
    const same = s.addTrip({ destination: 'Paris again', ...input, colorIndex: 0, color: '#12AB34' })
    expect(same.ideas.map((i) => i.title)).toEqual(['Picnic'])
    expect(s.pool).toHaveLength(0)
  })
  it('clears the waiting ideas of one custom color', () => {
    const s = useTripsStore()
    const t = s.addTrip({ destination: 'Paris', start: '2027-01-03', end: '2027-01-05', colorIndex: 0, color: '#12ab34' })
    s.addIdea(t.id, 'A', 'food'); s.concludeTrip(t.id)
    expect(s.clearPool(0)).toHaveLength(0) // preset 0 is a different color
    expect(s.clearPool('#12ab34')).toHaveLength(1)
  })
  it('the color sort groups identical custom colors and keeps different ones apart', () => {
    const mk = (id: string, start: string, color?: string) => ({ id, destination: id, code: id, start, end: start, colorIndex: 0, color, activities: [], ideas: [], todos: [], createdAt: 1 })
    const order = orderTrips([mk('a', '2027-01-01', '#12ab34'), mk('b', '2027-01-02'), mk('c', '2027-01-03', '#12ab34')], 'color', '2027-01-01').map((x) => x.id)
    expect(order).toEqual(['a', 'c', 'b'])
  })
  it('survives an export and import, and a bad color in a file is dropped instead of rejected', () => {
    const trip = { id: 't', destination: 'Rome', code: 'ROM', start: '2027-05-01', end: '2027-05-02', colorIndex: 4, color: '#12AB34', createdAt: 1, activities: [], ideas: [], todos: [] }
    const ok = parseBackup(JSON.stringify({ app: 'travelogue', format: 1, exportedAt: new Date().toISOString(), trips: [trip], prefs: {} }))
    expect(ok.ok && ok.data.trips[0].color).toBe('#12ab34')
    const bad = parseBackup(JSON.stringify({ app: 'travelogue', format: 1, exportedAt: new Date().toISOString(), trips: [{ ...trip, color: 'javascript:alert(1)' }], prefs: {} }))
    expect(bad.ok && bad.data.trips[0].color).toBeUndefined()
  })
  it('sameColor compares real colors, not indexes', () => {
    expect(sameColor({ colorIndex: 0 }, { colorIndex: 0, color: '#be123c' })).toBe(true)
    expect(sameColor({ colorIndex: 0 }, { colorIndex: 0, color: '#be123d' })).toBe(false)
  })
})
