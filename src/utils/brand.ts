import { TRIP_COLORS } from '@/types'

// The umbrella logo (32x32 vector). It is drawn in the colour of the soonest trip; with no trip it uses the default.
export const UMBRELLA_PATH =
  'M25.2,15.9c-.4-5.1-4.9-8.9-10-8.5-2.1.2-4,1.1-5.5,2.5-1.7,1.5-2.8,3.7-2.9,6-.1.7.4,1.4,1.2,1.4q0,0,0,0h7.3v4.6c0,1.5,1.2,2.7,2.7,2.7s2.6-1.2,2.6-2.7-.3-.6-.6-.6-.7.3-.7.6c0,.8-.6,1.4-1.3,1.4s-1.3-.6-1.3-1.4v-4.6h7.2c.8,0,1.3-.6,1.3-1.3Q25.2,15.9,25.2,15.9ZM8.1,16H8.1c.3-3.5,2.8-6.4,6.3-7.1-1,1.3-2.2,3.6-2.4,7.1H8.1ZM13.4,16c0-2.5.8-4.4,1.5-5.5.3-.5.7-1,1.1-1.5.4.5.8,1,1.1,1.5,1.1,1.9,1.5,4,1.5,5.5H13.4ZM19.9,16c0-3.5-1.3-5.8-2.3-7.1,3.5.7,6,3.6,6.3,7.1H19.9Z'
export const DEFAULT_BRAND = '#2b241d'
export const brandColorOf = (colorIndex: number | undefined): string =>
  colorIndex === undefined ? DEFAULT_BRAND : TRIP_COLORS[colorIndex % TRIP_COLORS.length]

/** Standalone SVG of the umbrella. With `tile` it sits on a rounded square (app icons) and the umbrella is scaled in. */
export function umbrellaSvg(color: string, tile?: string, scale = 1): string {
  const mark = `<path fill="${color}" d="${UMBRELLA_PATH}"/>`
  if (!tile) return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">${mark}</svg>`
  const off = (32 - 32 * scale) / 2
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="${tile}"/><g transform="translate(${off} ${off}) scale(${scale})">${mark}</g></svg>`
}

// ---- readable on any background
const lin = (v: number) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)
const rgb = (hex: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number]
const luminance = (hex: string) => { const [r, g, b] = rgb(hex); return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b) }
const toHex = (c: number[]) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')

/** WCAG contrast ratio between two #rrggbb colours (1 to 21). */
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}
/** The colour itself if it reads on `bg` (WCAG 3:1 for graphics), otherwise the nearest shade of it that does: darker on light, lighter on dark. */
export function readableOn(color: string, bg: string, min = 3): string {
  if (contrast(color, bg) >= min) return color
  const toward = luminance(bg) > 0.4 ? 0 : 255
  const base = rgb(color)
  for (let t = 0.05; t <= 1.0001; t += 0.05) {
    const c = toHex(base.map((v) => v + (toward - v) * t))
    if (contrast(c, bg) >= min) return c
  }
  return toward ? '#ffffff' : '#000000'
}

/** Text colour for a coloured surface: white or the dark brown, whichever contrasts more. */
export const onColor = (bg: string): string => (contrast('#ffffff', bg) >= contrast(DEFAULT_BRAND, bg) ? '#ffffff' : DEFAULT_BRAND)

/** Same value as the `surface` theme colour (for canvas/SVG code that cannot use CSS classes). */
export const SURFACE = '#e4e0db'
export const TILE_LIGHT = '#f2efe9'
export const TILE_DARK = '#2b241d'

/** Tab icon: the umbrella on its own rounded tile, so it never depends on the tab bar colour. The tile and umbrella flip for dark mode. */
export function faviconSvg(color: string): string {
  const light = readableOn(color, TILE_LIGHT), dark = readableOn(color, TILE_DARK)
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><style>.t{fill:${TILE_LIGHT}}.m{fill:${light}}@media (prefers-color-scheme:dark){.t{fill:${TILE_DARK}}.m{fill:${dark}}}</style><rect class="t" width="32" height="32" rx="7"/><path class="m" transform="translate(-4.8 -4.8) scale(1.3)" d="${UMBRELLA_PATH}"/></svg>`
}
export const faviconHref = (color: string): string => `data:image/svg+xml,${encodeURIComponent(faviconSvg(color))}`
