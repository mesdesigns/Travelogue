import { TRIP_COLORS } from '@/types'
import { contrast, DEFAULT_BRAND } from '@/utils/brand'

/**
 * Trip colors. A trip wears one of the 8 preset colors (`colorIndex`) or a custom one (`color`, #rrggbb).
 * A custom trip keeps `colorIndex` too: it points at the nearest preset, so anything that only knows presets
 * (an older app version on another device, a backup read by an older build) still shows a sensible color.
 * "Same color" (the idea pool, the color sort on Home) compares the real color, see `colorKey`.
 */
export interface ColorFields { colorIndex: number; color?: string }

const HEX6 = /^#[0-9a-f]{6}$/
const HEX3 = /^#[0-9a-f]{3}$/

/** "#ABC", "abc", "#a1b2c3" -> "#aabbcc"; null for anything that is not a color. */
export function normalizeHex(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  let s = raw.trim().toLowerCase()
  if (!s.startsWith('#')) s = '#' + s
  if (HEX3.test(s)) s = '#' + [...s.slice(1)].map((c) => c + c).join('')
  return HEX6.test(s) ? s : null
}

export const presetHex = (i: number): string => TRIP_COLORS[((i % TRIP_COLORS.length) + TRIP_COLORS.length) % TRIP_COLORS.length]

/** The color a trip shows. */
export const tripColor = (t: ColorFields): string => normalizeHex(t.color) ?? presetHex(t.colorIndex)
/** Identity of a color: two trips (or a trip and a waiting idea) with the same key are "the same place". */
export const colorKey = (t: ColorFields): string => tripColor(t)
export const sameColor = (a: ColorFields, b: ColorFields): boolean => colorKey(a) === colorKey(b)

const rgb = (hex: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number]
const toHex = (c: number[]) => '#' + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')

export function hexToHsl(hex: string): { h: number; s: number; l: number } {
  const [r, g, b] = rgb(hex).map((v) => v / 255)
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min
  const l = (max + min) / 2
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1))
  let h = 0
  if (d !== 0) {
    if (max === r) h = ((g - b) / d) % 6
    else if (max === g) h = (b - r) / d + 2
    else h = (r - g) / d + 4
    h *= 60; if (h < 0) h += 360
  }
  return { h, s, l }
}
export function hslToHex(h: number, s: number, l: number): string {
  const c = (1 - Math.abs(2 * l - 1)) * s
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1))
  const m = l - c / 2
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x]
  return toHex([(r + m) * 255, (g + m) * 255, (b + m) * 255])
}

/** Text on a trip color is white or the dark brown; a color is usable when one of them reads on it (WCAG AA, 4.5:1). */
export const READABLE_ON_COLOR = 4.5
export const isUsableColor = (hex: string): boolean => Math.max(contrast('#ffffff', hex), contrast(DEFAULT_BRAND, hex)) >= READABLE_ON_COLOR

/**
 * The color itself when text reads on it, otherwise the closest shade (same hue and saturation) that does.
 * Mid tones are the problem: neither white nor dark text reaches 4.5:1 on them, so they move to the nearer end.
 */
export function usableColor(hex: string): string {
  if (isUsableColor(hex)) return hex
  const { h, s, l } = hexToHsl(hex)
  for (let step = 0.01; step <= 1; step += 0.01) {
    for (const dir of l > 0.5 ? [1, -1] : [-1, 1]) {
      const cand = hslToHex(h, s, Math.max(0, Math.min(1, l + dir * step)))
      if (isUsableColor(cand)) return cand
    }
  }
  return DEFAULT_BRAND
}

/** sRGB hex -> OKLab (perceptually even: equal distances look like equal color differences). */
function oklab(hex: string): [number, number, number] {
  const [r, g, b] = rgb(hex).map((v) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 })
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s]
}
/** Lightness counts half: people name a color by its hue first ("a light blue" is still blue), so hue outweighs brightness. */
const L_WEIGHT = 0.5

/** Index of the preset that looks closest to `hex` (distance in OKLab, lightness down-weighted). */
export function nearestPreset(hex: string): number {
  const [L, a, b] = oklab(hex)
  let best = 0, bestD = Infinity
  TRIP_COLORS.forEach((c, i) => {
    const [pl, pa, pb] = oklab(c)
    const d = (L_WEIGHT * (L - pl)) ** 2 + (a - pa) ** 2 + (b - pb) ** 2
    if (d < bestD) { bestD = d; best = i }
  })
  return best
}

/** The fields a trip stores for a chosen color: a preset stays a plain index, anything else becomes a custom color. */
export function colorFields(hex: string): ColorFields {
  const n = normalizeHex(hex) ?? presetHex(0)
  const i = (TRIP_COLORS as readonly string[]).indexOf(n)
  return i >= 0 ? { colorIndex: i } : { colorIndex: nearestPreset(n), color: n }
}
