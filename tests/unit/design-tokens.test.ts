import { describe, expect, it } from 'vitest'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

const walk = (d: string): string[] => readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? walk(p) : [p] })
const vue = walk('src').filter((f) => f.endsWith('.vue'))

describe('design tokens', () => {
  it('components use the theme tokens, not the palette hex values', () => {
    const banned = /#(2b241d|e3ddd5|aaa|9a9086|33302e|e4e0db|5a5249|bdbdbd|cfc8bd|d6cec4)\b/i
    const hits = vue.filter((f) => banned.test(readFileSync(f, 'utf8')))
    expect(hits).toEqual([])
  })
  it('text is ink, never pure black', () => {
    const hits = vue.filter((f) => /\btext-black\b/.test(readFileSync(f, 'utf8')))
    expect(hits).toEqual([])
  })
  it('text on a trip color is chosen for contrast, not hard-coded white', () => {
    const css = readFileSync('src/style.css', 'utf8')
    for (const t of ['outline', 'surface', 'chip', 'dark', 'on-dark', 'on-dark-muted']) expect(css).toContain(`--color-${t}:`)
    for (const f of ['src/components/ui/TripCodeBadge.vue', 'src/components/trip/TripTicket.vue', 'src/components/trip/BottomNavbar.vue', 'src/components/trip/BookletCover.vue'])
      expect(readFileSync(f, 'utf8'), f).toContain('onColor(')
  })
  it('the day header is a date heading with a small trip-colored pill, not a ticket', () => {
    const src = readFileSync('src/components/trip/TripDayHeader.vue', 'utf8')
    expect(src).not.toContain('TripTicket')
    expect(src).toContain('rounded-full')
    expect(src).toContain('onColor(') // text on the pill is chosen for contrast
  })
})
