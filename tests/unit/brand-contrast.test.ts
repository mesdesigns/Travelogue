import { describe, expect, it } from 'vitest'
import { contrast, readableOn, faviconSvg, faviconHref } from '@/utils/brand'
import { TRIP_COLORS } from '@/types'

const LIGHT = '#f2efe9', DARK = '#2b241d'

describe('brand colour stays readable on any background', () => {
  it('computes WCAG contrast', () => {
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21, 0)
    expect(contrast('#777777', '#777777')).toBeCloseTo(1, 5)
  })
  it('keeps a colour that already contrasts, and fixes one that does not', () => {
    expect(readableOn('#2a4d8f', LIGHT)).toBe('#2a4d8f')
    const teal = readableOn('#63a6a1', LIGHT)
    expect(teal).not.toBe('#63a6a1')
    expect(contrast(teal, LIGHT)).toBeGreaterThanOrEqual(3)
  })
  it('lightens on dark backgrounds', () => {
    const c = readableOn('#613f26', DARK)
    expect(contrast(c, DARK)).toBeGreaterThanOrEqual(3)
  })
  it('every trip colour and the default are readable on both the light and the dark tile', () => {
    for (const c of [...TRIP_COLORS, DARK]) {
      expect(contrast(readableOn(c, LIGHT), LIGHT), c).toBeGreaterThanOrEqual(3)
      expect(contrast(readableOn(c, DARK), DARK), c).toBeGreaterThanOrEqual(3)
    }
  })
  it('keeps the hue family: still a #rrggbb colour', () => {
    expect(readableOn('#d17aac', LIGHT)).toMatch(/^#[0-9a-f]{6}$/)
  })
})

describe('favicon', () => {
  it('sits on its own tile and flips tile and umbrella colours in dark mode', () => {
    const svg = faviconSvg('#63a6a1')
    expect(svg).toContain('<rect')
    expect(svg).toContain('prefers-color-scheme:dark')
    expect(svg).toContain('M25.2,15.9c-.4-5.1')
  })
  it('the light variant is the trip colour when it already reads well', () => {
    expect(decodeURIComponent(faviconHref('#2a4d8f'))).toContain('#2a4d8f')
  })
})

import { onColor } from '@/utils/brand'
describe('text on a trip-coloured surface', () => {
  it('is readable (4.5:1) on every trip colour: white on dark ones, dark brown on pale ones', () => {
    for (const c of TRIP_COLORS) expect(contrast(onColor(c), c), c).toBeGreaterThanOrEqual(4.5)
    expect(onColor('#63a6a1')).toBe('#2b241d')
    expect(onColor('#be123c')).toBe('#ffffff')
  })
})
