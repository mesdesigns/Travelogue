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
