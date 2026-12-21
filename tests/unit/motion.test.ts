import { afterEach, describe, expect, it, vi } from 'vitest'
import { prefersReducedMotion, scrollBehavior } from '@/utils/motion'
import { haptic } from '@/utils/haptics'

const os = (reduce: boolean) => vi.stubGlobal('matchMedia', (q: string) => ({ matches: reduce && q.includes('reduce') }))

describe('reduced motion', () => {
  afterEach(() => { vi.unstubAllGlobals(); document.documentElement.classList.remove('reduce-motion') })

  it('is on for the in-app switch or the device setting, off otherwise', () => {
    os(false); expect(prefersReducedMotion()).toBe(false)
    document.documentElement.classList.add('reduce-motion'); expect(prefersReducedMotion()).toBe(true)
    document.documentElement.classList.remove('reduce-motion'); os(true); expect(prefersReducedMotion()).toBe(true)
  })
  it('programmatic scrolling is not animated when motion is reduced', () => {
    os(false); expect(scrollBehavior()).toBe('smooth')
    os(true); expect(scrollBehavior()).toBe('auto')
  })
  it('haptics also follow the device setting, not only the in-app switch', () => {
    const vibrate = vi.fn(); vi.stubGlobal('navigator', { vibrate })
    os(true); haptic('tick'); expect(vibrate).not.toHaveBeenCalled()
    os(false); haptic('tick'); expect(vibrate).toHaveBeenCalledTimes(1)
  })
})

describe('haptics on iOS (no Vibration API)', () => {
  afterEach(() => { vi.unstubAllGlobals(); document.querySelectorAll('[data-haptic]').forEach((e) => e.remove()) })
  const iphone = () => vi.stubGlobal('navigator', { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', maxTouchPoints: 5 })

  it('taps a hidden switch input, which is what makes Safari 17.4+ buzz', () => {
    iphone(); os(false)
    haptic('select')
    const input = document.querySelector<HTMLInputElement>('[data-haptic] input[type="checkbox"]')
    expect(input).not.toBeNull()
    expect(input!.getAttribute('switch')).not.toBeNull()
    expect(input!.checked).toBe(true) // the click flipped it
    haptic('select'); expect(input!.checked).toBe(false)
  })
  it('stays silent with reduced motion and on devices that are neither', () => {
    iphone(); os(true); haptic('select')
    expect(document.querySelector('[data-haptic]')).toBeNull()
    vi.stubGlobal('navigator', { userAgent: 'Mozilla/5.0 (X11; Linux x86_64)', maxTouchPoints: 0 }); os(false); haptic('select')
    expect(document.querySelector('[data-haptic]')).toBeNull()
  })
  it('is hidden from screen readers and taps', () => {
    iphone(); os(false); haptic('tick')
    const host = document.querySelector<HTMLElement>('[data-haptic]')!
    expect(host.getAttribute('aria-hidden')).toBe('true')
  })
})
