import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { detectLayout, isLayoutMode, resolveLayout, LAYOUT_MODES } from '@/utils/layout'
import { useSettingsStore } from '@/stores/settings'
import { SYNCED_KEYS } from '@/utils/syncSettings'

const vp = (width: number, height: number, coarse = false) => ({ width, height, coarse })

describe('detectLayout: what kind of device is this', () => {
  it('phones are mobile, upright and turned sideways', () => {
    expect(detectLayout(vp(375, 667, true))).toBe('mobile')
    expect(detectLayout(vp(430, 932, true))).toBe('mobile')
    expect(detectLayout(vp(932, 430, true))).toBe('mobile') // landscape phone: still a phone
    expect(detectLayout(vp(320, 640, true))).toBe('mobile')
  })
  it('a narrow browser window is mobile, whatever the pointer', () => {
    expect(detectLayout(vp(600, 900))).toBe('mobile')
    expect(detectLayout(vp(699, 800))).toBe('mobile')
  })
  it('tablets are tablets in both orientations, even when 1024px or more wide', () => {
    expect(detectLayout(vp(768, 1024, true))).toBe('tablet')
    expect(detectLayout(vp(834, 1194, true))).toBe('tablet')
    expect(detectLayout(vp(1180, 820, true))).toBe('tablet') // iPad turned sideways has no mouse
    expect(detectLayout(vp(1366, 1024, true))).toBe('tablet')
  })
  it('a mouse or trackpad window is a tablet from 700px and a desktop from 1024px', () => {
    expect(detectLayout(vp(700, 800))).toBe('tablet')
    expect(detectLayout(vp(1023, 768))).toBe('tablet')
    expect(detectLayout(vp(1024, 768))).toBe('desktop')
    expect(detectLayout(vp(1440, 900))).toBe('desktop')
  })
})

describe('layout mode', () => {
  it('Auto follows the device, the other modes win over it', () => {
    expect(resolveLayout('auto', vp(1440, 900))).toBe('desktop')
    expect(resolveLayout('auto', vp(390, 844, true))).toBe('mobile')
    for (const m of ['mobile', 'tablet', 'desktop'] as const) {
      expect(resolveLayout(m, vp(1440, 900))).toBe(m)
      expect(resolveLayout(m, vp(390, 844, true))).toBe(m)
    }
  })
  it('knows exactly four modes, Auto first', () => {
    expect([...LAYOUT_MODES]).toEqual(['auto', 'mobile', 'tablet', 'desktop'])
    expect(isLayoutMode('tablet')).toBe(true)
    expect(isLayoutMode('phone')).toBe(false)
    expect(isLayoutMode(undefined)).toBe(false)
  })
})

describe('layout mode setting', () => {
  beforeEach(() => { localStorage.clear(); setActivePinia(createPinia()) })
  it('is Auto by default', () => { expect(useSettingsStore().state.layoutMode).toBe('auto') })
  it('is remembered on this device', async () => {
    useSettingsStore().state.layoutMode = 'desktop'
    await new Promise((r) => setTimeout(r, 0))
    setActivePinia(createPinia())
    expect(useSettingsStore().state.layoutMode).toBe('desktop')
  })
  it('falls back to Auto when the stored value is not a layout', () => {
    localStorage.setItem('travelogue-v2-settings', JSON.stringify({ onboarded: true, layoutMode: 'watch' }))
    expect(useSettingsStore().state.layoutMode).toBe('auto')
  })
  it('does not follow the person to other devices (a phone must not inherit the laptop choice)', () => {
    expect((SYNCED_KEYS as readonly string[]).includes('layoutMode')).toBe(false)
  })
})
