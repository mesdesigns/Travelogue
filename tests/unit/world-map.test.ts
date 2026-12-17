import { describe, expect, it } from 'vitest'
import { fromMap, MAP_H, MAP_W, onMap, toMap } from '@/utils/worldMap'
import { isValidPlace, resolvePlace } from '@/utils/places'

// Outlines measured in src/assets/settings/world-map.svg (the bounding boxes of its continents), in map units.
describe('world map projection', () => {
  const near = (a: number, b: number, tol: number) => expect(Math.abs(a - b), `${a} vs ${b}`).toBeLessThanOrEqual(tol)
  it('puts the extremes of the continents on the edges of the picture', () => {
    const greenlandNorth = toMap({ lat: 83.63, lon: -32.5 }); near(greenlandNorth.y, 0, 1)
    const patagoniaSouth = toMap({ lat: -55.98, lon: -67.3 }); near(patagoniaSouth.y, 205, 3)
    const alaskaWest = toMap({ lat: 65.6, lon: -168.1 }); near(alaskaWest.x, 0, 1)
    const capeAgulhas = toMap({ lat: -34.83, lon: 20.0 }); near(capeAgulhas.y, 177.8, 3) // bottom of the Africa / Eurasia outline
    const greenlandWest = toMap({ lat: 76.5, lon: -73.0 }); near(greenlandWest.x, 84.2, 2)
    const greenlandEast = toMap({ lat: 81.0, lon: -11.3 }); near(greenlandEast.x, 138.9, 2)
    const australiaSouth = toMap({ lat: -39.14, lon: 146.4 }); near(australiaSouth.y, 182.6, 3) // Wilsons Promontory, bottom of the Australia outline
    const capeYork = toMap({ lat: -10.68, lon: 142.53 }); near(capeYork.y, 156.8, 3)
    near(toMap({ lat: -26.2, lon: 113.15 }).x, 250.8, 3); near(toMap({ lat: -28.6, lon: 153.64 }).x, 285.8, 3) // west and east coast of Australia
  })
  it('wraps the far east of Russia to the right end', () => {
    near(toMap({ lat: 66, lon: -170 }).x, MAP_W, 3)
    expect(toMap({ lat: 48.86, lon: 2.35 }).x).toBeGreaterThan(140) // Paris sits left of the middle of Eurasia
  })
  it('goes back and forth without drifting', () => {
    for (const p of [{ lat: 48.86, lon: 2.35 }, { lat: -33.92, lon: 18.42 }, { lat: 35.68, lon: 139.69 }, { lat: 40.71, lon: -74.01 }, { lat: -36.85, lon: 174.76 }]) {
      const pt = toMap(p); const back = fromMap(pt.x, pt.y)
      near(back.lat, p.lat, 0.02); near(back.lon, p.lon, 0.02)
    }
  })
  it('knows what is on the picture', () => {
    expect(onMap(toMap({ lat: 48.86, lon: 2.35 }))).toBe(true)
    expect(onMap(toMap({ lat: -77.85, lon: 166.67 }))).toBe(false) // Antarctica is cut off
    expect(MAP_H).toBe(205)
  })
})

describe('resolving a destination', () => {
  const at = (s: string) => resolvePlace(s)
  it('finds cities and countries however they are written', () => {
    expect(at('Paris')).toEqual({ lat: 48.86, lon: 2.35 })
    expect(at('  PARIS 2027 ')).toEqual({ lat: 48.86, lon: 2.35 })
    expect(at('Weekend in Lisbon!')).toMatchObject({ lat: 38.72 })
    expect(at('Zürich')).toEqual(at('Zurich'))
    expect(at('Köln')).toEqual(at('Cologne'))
    expect(at('Japan')).toMatchObject({ lat: 36.2 })
  })
  it('prefers the longest name', () => {
    expect(at('New York')).toMatchObject({ lat: 40.71, lon: -74.01 })
    expect(at('Santiago de Compostela')).toMatchObject({ lat: 42.88 })
    expect(at('Santiago')).toMatchObject({ lat: -33.45 })
  })
  it('does not guess inside words, and says so when it does not know', () => {
    expect(at('Barcelonetta')).toBeNull()
    expect(at('Atlantis')).toBeNull()
    expect(at('')).toBeNull()
    expect(at('   ')).toBeNull()
  })
  it('returns valid places that are on the picture', () => {
    for (const d of ['Paris', 'Tokyo', 'Sydney', 'Reykjavik', 'Cape Town', 'Honolulu', 'Lima', 'Auckland', 'Anchorage', 'Tromso']) {
      const p = at(d)!
      expect(isValidPlace(p)).toBe(true)
      expect(onMap(toMap(p)), d).toBe(true)
    }
    expect(isValidPlace({ lat: 91, lon: 0 })).toBe(false)
    expect(isValidPlace({ lat: 'x', lon: 0 })).toBe(false)
    expect(isValidPlace(null)).toBe(false)
  })
})
