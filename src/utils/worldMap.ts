import type { Place } from '@/utils/places'

/**
 * The world map picture (src/assets/settings/world-map.svg, 318 x 205) is a Mercator map cut at 83.6°N and 56°S, starting at
 * longitude -168.1° (the western tip of Alaska). These functions turn a place into a point on that picture and back, so the
 * dots on the travel map sit on the right spot. tests/unit/world-map.test.ts checks them against the outlines in the SVG.
 */
export const MAP_W = 318
export const MAP_H = 205
const WEST = -168.1
const TOP = Math.log(Math.tan(Math.PI / 4 + (83.63 * Math.PI) / 360)) // Mercator y of the top edge (Greenland's north tip)
const R = MAP_W / (2 * Math.PI)
const mercator = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (Math.max(-85, Math.min(85, lat)) * Math.PI) / 360))

/** Longitude -> 0..360 starting at the west edge of the picture (Chukotka wraps to the east end). */
const shift = (lon: number) => { let d = lon - WEST; d = ((d % 360) + 360) % 360; return d }

export function toMap(p: Place): { x: number; y: number } {
  return { x: (shift(p.lon) / 360) * MAP_W, y: (TOP - mercator(p.lat)) * R }
}
export function fromMap(x: number, y: number): Place {
  const lon = (x / MAP_W) * 360 + WEST
  const lat = (2 * Math.atan(Math.exp(TOP - y / R)) - Math.PI / 2) * (180 / Math.PI)
  return { lat: Math.round(lat * 100) / 100, lon: Math.round((lon > 180 ? lon - 360 : lon) * 100) / 100 }
}
export const onMap = (pt: { x: number; y: number }) => pt.x >= 0 && pt.x <= MAP_W && pt.y >= 0 && pt.y <= MAP_H
